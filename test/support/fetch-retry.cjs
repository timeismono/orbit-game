// 测试基础设施补丁（不改任何业务断言）：
// 本机 wrangler dev 的 workerd 会关闭空闲 keep-alive 连接，Node 内置 fetch(undici)
// 复用池中的死连接时抛出 "fetch failed"（ECONNRESET）。POST 默认不自动重试，
// 于是业务 flow 测试在 setup 阶段被这条与代码无关的网络抖动打断。
// 这里只对「连接层失败」做有限次退避重试，业务 4xx/5xx 一律原样返回。
const nativeFetch = globalThis.fetch;
const MAX_RETRY = 3;

globalThis.fetch = async function patchedFetch(input, init) {
  let lastError = null;
  for (let attempt = 0; attempt < MAX_RETRY; attempt += 1) {
    try {
      return await nativeFetch(input, init);
    } catch (error) {
      lastError = error;
      const code = error && (error.code || (error.cause && error.cause.code));
      // 仅重试连接层错误；其他异常直接抛出
      if (!["ECONNRESET", "ECONNREFUSED", "EPIPE", "UND_ERR_SOCKET"].includes(code)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
    }
  }
  throw lastError;
};
