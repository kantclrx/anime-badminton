// ข้อมูลสกิลทั้งหมด แยกจากกติกา   ไม่มีอันไหนตีแรงขึ้นหรือวิ่งเร็วขึ้น มีแต่หลอกให้เชื่อผิด หรืออ่านออก
// kind: shot = เตรียมไว้แล้วติดไปกับลูกที่ตีครั้งต่อไป   now = ได้ผลทันที
// end = ความจริงเปิดเผยตอนลูกบินไปแล้วกี่ส่วนของทาง   ก่อนนั้นเกมไม่ช่วยคนรับวิ่ง
export const SKILLS = {
  twin: { name: 'Twin Shot', kind: 'shot', cost: 45, end: .38, color: '#7dd8ff', text: 'Two shuttles fly. One is fake and fades out. Best on slow shots.', beat: 'Only the real one has a shadow.' },
  swerve: { name: 'Swerve', kind: 'shot', cost: 24, end: .5, color: '#b48bff', text: 'Starts one way, then bends to where you aimed. Best on slow shots.', beat: 'It bends the whole way. Wait before you run.' },
  step: { name: 'Quick Step', kind: 'now', cost: 30, color: '#8df06a', text: 'Fooled? Get your balance back at once and push off fast.', beat: 'It only fixes one mistake. Go to the other side next.' },
  eye: { name: 'Hawk Eye', kind: 'now', cost: 35, color: '#ffd23d', text: 'You see where their next shot lands at once. Trick shots do not fool you.', beat: 'It lasts one shot. Play safe, then attack.' },
  vanish: { name: 'Vanish', kind: 'shot', ult: true, cost: 100, end: .54, color: '#ff7ad9', text: 'The shuttle disappears for half its flight. Best on slow shots.', beat: 'Its shadow stays on the floor.' },
  tempo: { name: 'False Tempo', kind: 'now', ult: true, cost: 100, shots: 3, color: '#ff8a3c', text: 'For your next 3 shots they see your swing twice as late.', beat: 'Do not trust the swing. Stay in the middle and react.' },
};
export const BASIC = Object.keys(SKILLS).filter(k => !SKILLS[k].ult), ULTS = Object.keys(SKILLS).filter(k => SKILLS[k].ult);
export const MINE = ['twin', 'step', 'tempo'], RIVAL = ['swerve', 'eye', 'vanish'];
export const CUT = [90, 30]; // ภาพตัดเข้าท่า: ครั้งแรกของแมตช์ 1.5 วินาที ครั้งต่อไป 0.5
// พลังได้จากฝีมือเท่านั้น ไม่แจกตอนโดนนำ
// ท่าไม้ตายมีหลอดของตัวเอง โตช้ากว่า (ULTGAIN) สกิลจึงไม่แย่งพลังไป
export const ULTGAIN = .55;
export const GAIN = { hit: 3, clean: 7, long: 3, place: 4, fool: 12, read: 7 };
export const goodKit = k => Array.isArray(k) && k.length === 3 && k[0] !== k[1] && BASIC.includes(k[0]) && BASIC.includes(k[1]) && ULTS.includes(k[2]);
