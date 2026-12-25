// 仅供说明商圈与竞品关系，不使用真实地理坐标。
export function districtMap() {
  return `<svg class="map" viewBox="0 0 360 154" role="img" aria-label="成都商圈示意，本店在锦江北侧，周围有全季、亚朵、汉庭三家虚构门店">
  <defs>
    <pattern id="blocks" width="62" height="38" patternUnits="userSpaceOnUse" patternTransform="rotate(-17)">
      <rect width="62" height="38" fill="#f9f5e5"/>
      <path fill="#dedfd1" d="M1 1h26v16H1zM29 1h31v11H29zM1 19h11v17H1zM14 19h13v17H14zM29 14h18v22H29zM49 14h11v22H49z"/>
      <path fill="none" stroke="#ced2c4" stroke-width="3" d="M5 14V5h17v9M32 6h23M43 17v15H33V17M18 23h5v10"/>
    </pattern>
    <pattern id="trees" width="9" height="9" patternUnits="userSpaceOnUse">
      <rect width="9" height="9" fill="#bfd4ae"/><circle cx="3" cy="3" r="1.2" fill="#a1bd94"/>
    </pattern>
    <path id="river" d="M-8 83C76 54 82 145 186 105S278 53 370 78"/>
    <path id="roads" d="M68 -7L125 165M212 -10L262 165M-8 60L218 -8M145 165L367 96M-5 14L365 135M-5 133L366 16"/>
  </defs>
  <rect width="360" height="154" fill="url(#blocks)"/>
  <path fill="url(#trees)" d="M-2 92l46-8 26 24 15 49H-2zM235 -1h71l9 32-62 17zM289 129l66-19 8 46h-66z"/>
  <use href="#river" fill="none" stroke="#acc69d" stroke-width="29"/>
  <use href="#river" fill="none" stroke="#83b8be" stroke-width="22"/>
  <use href="#river" fill="none" stroke="#acd5d6" stroke-width="19"/>
  <use href="#roads" fill="none" stroke="#c7c6b4" stroke-width="7"/>
  <use href="#roads" fill="none" stroke="#fffcec" stroke-width="5"/>
  <g font-size="11" letter-spacing="2" fill="#526657" font-weight="600">
    <text x="93" y="23">商旅区</text><text x="13" y="141">休闲区</text>
    <text transform="translate(128 125) rotate(-4)" fill="#34616b">锦江</text>
  </g>
  <g transform="translate(336 18)" text-anchor="middle" fill="#304539">
    <text font-size="10">N</text><path d="M0 3l-5 14 5-3 5 3z"/>
  </g>
  <g font-size="13" font-weight="600" fill="#293e33">
    ${[
      [29, 49, "全季"],
      [267, 46, "亚朵"],
      [245, 125, "汉庭"],
    ]
      .map(
        ([x, y, name]) =>
          `<g transform="translate(${x} ${y})"><rect x="-6" y="-12" width="50" height="23" rx="5" fill="#fffdf4" stroke="#b6b9a7"/><circle r="3.5" cx="3" fill="#aa643b"/><text x="12" y="5">${name}</text></g>`,
      )
      .join("")}
  </g>
  <g transform="translate(174 79)">
    <circle r="17" fill="var(--accent)" opacity=".18"/>
    <path d="M0 4C-5-3-13-12-13-19a13 13 0 0 1 26 0C13-12 5-3 0 4Z" fill="var(--accent)" stroke="#fffdf4" stroke-width="2"/>
    <circle cy="-19" r="5" fill="#fffdf4"/>
    <rect x="15" y="-31" rx="4" width="42" height="24" fill="var(--accent)"/>
    <text x="23" y="-14" fill="white" font-size="13" font-weight="700">本店</text>
  </g></svg>`;
}
