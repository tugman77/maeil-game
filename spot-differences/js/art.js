/* 매일게임을 위해 직접 그린 원본 SVG. 각 물체와 변화는 해당 80×100 영역 안에만 있다.
   외부 그림·폰트·상표·캐릭터를 사용하지 않는다. 좌표계 320×200, 4열×2행. */
const SpotArt = (() => {
  const wrap = body => `<g stroke="#354f46" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
  const scenes = [
    {
      name: '햇살 드는 마당', sky: '#d9eef0', ground: '#abc997',
      descriptions: ['해의 테두리가 달라요', '구름 옆 빗방울이 달라요', '집 창문의 가로살이 달라요', '나무 열매 수가 달라요', '화분 꽃의 가운데가 달라요', '물뿌리개의 줄무늬가 달라요', '벤치의 가운데 다리가 달라요', '고양이 꼬리 모양이 달라요'],
      objects: [
        d => `<circle cx="40" cy="44" r="${d ? 23 : 17}" fill="#edbc4b"/><path d="M40 12v5m0 54v5M9 44h5m52 0h5M18 22l4 4m36 36 4 4m0-44-4 4M22 62l-4 4"/>`,
        d => `<path d="M15 52c-13-13 6-28 18-20 6-22 39-14 33 6 18 3 13 23 0 23H20Z" fill="#fffdf2"/>${d ? '<path d="M39 70q-12 16 0 16t0-16" fill="#4582a3"/>' : ''}`,
        d => `<path d="M10 43 40 17 70 43" fill="#c5694e"/><path d="M16 43h48v43H16Z" fill="#ffe2a3"/><rect x="28" y="52" width="24" height="24" rx="2" fill="#74aec2"/><path d="M40 52v24${d ? 'M28 64h24' : ''}"/>`,
        d => `<path d="M40 52v35m-2-20-12-9m14 15 14-13"/><path d="M13 42c-4-32 49-41 54-7 23 25-13 40-27 28C18 75 0 55 13 42Z" fill="#579668"/><circle cx="27" cy="43" r="6" fill="#dc7449"/>${d ? '<circle cx="51" cy="50" r="6" fill="#dc7449"/>' : ''}`,
        d => `<path d="M40 59V28m0 20-16-9m16 15 16-10"/><path d="M23 59h34l-5 27H28Z" fill="#d58a65"/><path d="M40 19c-20-19-30 14-12 16-17 19 15 31 16 10 20 10 29-22 8-21 0-18-18-20-12-5Z" fill="#f3cf65"/><circle cx="40" cy="31" r="${d ? 10 : 5}" fill="#9f5c40"/>`,
        d => `<path d="M22 48V32c0-15 36-15 36 0v14" fill="none"/><path d="M15 43h43l-3 38H20Z" fill="#68a5b0"/><path d="m57 53 13-12 4 8-17 19" fill="#68a5b0"/>${d ? '<path d="M25 56h24m-24 10h24"/>' : ''}`,
        d => `<path d="M10 27h60v12H10Zm0 23h60v12H10Z" fill="#d0a16a"/><path d="M17 39v42m46-42v42${d ? 'M40 62v19' : ''}"/><path d="M9 63h62"/>`,
        d => `<ellipse cx="38" cy="65" rx="19" ry="20" fill="#f3d19a"/><path d="m21 37 1-18 14 10 17-10 2 20c0 24-37 24-34-2Z" fill="#f3d19a"/><path d="M31 40h1m13 0h1m-9 7h3"/><path d="${d ? 'M55 72c28 9 21-26 6-17' : 'M55 72q20 4 17-15'}" fill="none" stroke-width="7"/>`,
      ],
    },
    {
      name: '오후의 찻집', sky: '#f4e6cc', ground: '#dcbf99',
      descriptions: ['시계 바늘 방향이 달라요', '창문 커튼이 달라요', '액자 속 산 모양이 달라요', '전등의 장식이 달라요', '찻잔 손잡이가 달라요', '빵의 칼집 수가 달라요', '책등의 줄무늬가 달라요', '화병 잎사귀가 달라요'],
      objects: [
        d => `<circle cx="40" cy="48" r="27" fill="#fff9e9"/><path d="M40 28v20${d ? 'h17' : 'l-13 12'}"/><circle cx="40" cy="48" r="3" fill="#354f46"/>`,
        d => `<rect x="10" y="18" width="60" height="65" rx="3" fill="#9ac7d1"/><path d="M40 18v65M10 50h60"/>${d ? '<path d="M10 18h18l-6 65H10Zm42 0h18v65H58Z" fill="#c67559"/>' : ''}`,
        d => `<rect x="9" y="23" width="62" height="53" rx="2" fill="#b58963"/><rect x="16" y="30" width="48" height="39" fill="#dfefeb"/><path d="m18 65 18-26 15 26Z${d ? 'm17 0 10-17 12 17Z' : ''}" fill="#608e77"/>`,
        d => `<path d="M40 8v24"/><path d="M25 32h30l14 32H11Z" fill="#e1ac53"/><path d="M30 70q10 12 20 0" fill="#fff5ce"/>${d ? '<circle cx="40" cy="47" r="7" fill="#fff5ce"/>' : ''}`,
        d => `<ellipse cx="37" cy="83" rx="30" ry="5" fill="#fbf2df"/><path d="M16 43h38v24c0 22-38 22-38 0Z" fill="#faf4e5"/><ellipse cx="35" cy="43" rx="19" ry="5" fill="#85583f"/>${d ? '' : '<path d="M55 49c26-8 22 27 0 19" fill="none"/>'}<path d="M29 30q-6-7 0-14m13 14q-6-7 0-14" fill="none"/>`,
        d => `<ellipse cx="40" cy="77" rx="33" ry="8" fill="#fcf4df"/><path d="M11 62C10 22 67 19 70 62q-29 18-59 0Z" fill="#dba65e"/><path d="m27 38-5 17m21-22-5 20${d ? 'm21-13-5 17' : ''}" stroke="#815635" stroke-width="4"/>`,
        d => `<path d="M14 38h52v13H14Z" fill="#6a9e99"/><path d="M10 54h53v13H10Z" fill="#d38963"/><path d="M17 70h52v13H17Z" fill="#e3bd5d"/>${d ? '<path d="M23 40v9m0 7v9m4 7v9"/>' : ''}`,
        d => `<path d="M40 58V20m0 16 15-10m-15 19L24 34"/><path d="M31 53h18c-6 10 16 19 9 31H22c-7-12 15-21 9-31Z" fill="#73a9ad"/><path d="M40 25Q21 22 26 10q15-3 14 15Z" fill="#56866a"/>${d ? '<path d="M42 42q22-16 23 0-11 11-23 0Z" fill="#56866a"/>' : ''}`,
      ],
    },
    {
      name: '고요한 바닷가', sky: '#d6eaf3', ground: '#91bec4',
      descriptions: ['해 안쪽 고리가 달라요', '새의 수가 달라요', '등대의 띠 수가 달라요', '배의 돛 모양이 달라요', '소라의 무늬가 달라요', '양동이의 손잡이가 달라요', '파라솔의 꼭지가 달라요', '모래성 문의 모양이 달라요'],
      objects: [
        d => `<circle cx="40" cy="42" r="24" fill="#f1ca70"/>${d ? '<circle cx="40" cy="42" r="13" fill="none"/>' : ''}`,
        d => `<path d="M13 44q12-18 24 0 12-18 24 0" fill="none"/>${d ? '<path d="M28 68q8-12 16 0 8-12 16 0" fill="none"/>' : ''}`,
        d => `<path d="M23 80 28 33h24l5 47Z" fill="#fff5df"/><path d="M22 33h36L40 18Z" fill="#c16c54"/><path d="M27 46h26${d ? 'M25 63h30' : ''}" stroke="#c16c54" stroke-width="8"/><path d="M34 27h12v9H34Z" fill="#f6cd65"/>`,
        d => `<path d="M8 70h64L58 85H23Z" fill="#b57352"/><path d="M40 15v55"/><path d="${d ? 'M44 20 69 60H44Z' : 'M35 20 12 60h23Z'}" fill="#fff7df"/>`,
        d => `<path d="M12 70C-2 35 44 17 63 38c22 31-12 50-28 34-18-18 14-30 19-14" fill="#e2a287"/>${d ? '<path d="m17 45 9 7m0-18 8 8m5-13 2 10"/>' : ''}`,
        d => `<path d="M16 46h48l-6 37H22Z" fill="#e5b45c"/><ellipse cx="40" cy="46" rx="24" ry="5" fill="#f7dc9c"/>${d ? '' : '<path d="M19 44c0-38 42-38 42 0" fill="none"/>'}<path d="M32 61h16"/>`,
        d => `<path d="M40 41v45"/><path d="M8 45q32-51 64 0Z" fill="#cd7f62"/><path d="M25 45q15-49 30 0Z" fill="#f6df9f"/>${d ? '<path d="M40 14V7" stroke-width="5"/>' : ''}`,
        d => `<path d="M13 83V48h14V32h26v16h14v35Z" fill="#e8ca8e"/><path d="M27 32V23m13 9V23m13 9V23M13 49V40m54 9V40" stroke-width="8"/><path d="${d ? 'M33 83V61h14v22' : 'M33 83V68q7-16 14 0v15'}" fill="#936747"/>`,
      ],
    },
  ];
  function cell(scene, index, changed) { return wrap(scenes[scene].objects[index](changed)); }
  function render(scene, changes = [], view = '0 0 320 200') {
    const s = scenes[scene];
    const objects = s.objects.map((_, i) => `<g transform="translate(${i % 4 * 80} ${Math.floor(i / 4) * 100})">${cell(scene, i, changes.includes(i))}</g>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" aria-hidden="true" focusable="false"><rect width="320" height="200" fill="${s.sky}"/><path d="M0 92Q90 80 160 94T320 90V200H0Z" fill="${s.ground}"/>${objects}</svg>`;
  }
  return { scenes, cell, render };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SpotArt;
