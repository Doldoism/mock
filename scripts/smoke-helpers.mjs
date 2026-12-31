/** 冒烟测试默认跳过 v6.5.2 公告弹窗，避免遮挡页面操作；公告自身另有 smoke-announce 校验。 */
export async function skipAnnouncements(ctx) {
  await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem("mock:announce:dismissed:v1", "6.5.2");
    } catch {
      /* ignore */
    }
  });
}
