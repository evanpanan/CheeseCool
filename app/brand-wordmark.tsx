/** Follow the page language, including before hydration and in the offline shell. */
export function BrandWordmark() {
  return <>
    <span className="brand-wordmark" aria-hidden="true">
      <span className="brand-zh">芝士<span className="brand-accent">酷</span></span>
      <span className="brand-default">Cheese<span className="brand-accent">Cool</span></span>
    </span>
    <span className="brand-home-label">
      <span className="brand-zh">芝士酷 首页</span>
      <span className="brand-default">CheeseCool 首页</span>
    </span>
  </>;
}
