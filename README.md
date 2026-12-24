# แบดมินตันอนิเมะ: ขั้นที่ 2
ตีโต้และหลอกคู่แข่ง กับบอทหรือกับเพื่อนผ่านลิงก์ ยังไม่มีสกิล ข้อความในเกมเป็นอังกฤษทั้งหมด
- `js/sim.js` กติกา 60 ครั้ง/วินาที ไม่สุ่ม เลขปรับความรู้สึกอยู่ใน `T`   `js/flight.js` การบินของลูก   `js/bot.js` บอทและครูฝึก   `js/assist.js` เดินกลับกลางคอร์ตเอง
- `js/scene.js` โรงยิม สนาม กล้อง (ขนาดจริงเป็นเมตร)   `js/moves.js` ท่าตามเวลา (0 = โดนลูก)   `js/rig.js` เลือกท่า ก้าวเท้า ข้อต่อ   `js/body.js` โมเดลและสี   `js/input.js` `js/sound.js` `js/main.js`
- ทดสอบ: `node --test test/*.mjs`   สมดุล: `tools/all.sh 6`   เปิดเล่น: เสิร์ฟโฟลเดอร์นี้ด้วยเว็บเซิร์ฟเวอร์ใดก็ได้
- โมเดล: VRoid Studio sample ของ VRoid Project สัญญา CC0 (https://opengameart.org/content/vroid-studio-cc0-models) แปลงด้วย `tools/model/bake.py` เป็น `assets/player.*`
- ความเร็วลูก: ทุกแบบใช้เวลาจริง ยกเว้นลูกตบที่เล่นที่ 80% (`T.smashRate`)   วัดด้วย `node tools/speeds.mjs`
- เล่นกับเพื่อน: `js/net.js` rollback และการหลุด/กลับมา (ไม่รู้จักเว็บ ทดสอบใน node ได้)   `js/online.js` ห้องและหน้ารอ   `js/webroom.js` ท่อส่ง   `server/` ตัวส่งต่อ (Cloudflare และ node)   ขึ้นเว็บ: `docs/web.md`
- วัด: `node tools/lag.mjs` ผลของเน็ตช้า   `node tools/fair.mjs mouse stick 80` คอมเทียบมือถือ
- สกิล (ตัวทดลองขั้นที่ 3 ปิดเป็นค่าเริ่มต้น): ข้อมูลอยู่ใน `js/skills.js` ผลอยู่ใน `js/sim.js` เหตุผลและตัวเลขอยู่ใน `docs/skills.md`   วัดสมดุล: `node tools/kits.mjs 700`
