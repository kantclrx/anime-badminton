# แบดมินตันอนิเมะ: ขั้นที่ 1
ตีโต้และหลอกคู่แข่งกับบอท ยังไม่มีสกิล ข้อความในเกมเป็นอังกฤษทั้งหมด
- `js/sim.js` กติกา 60 ครั้ง/วินาที ไม่สุ่ม เลขปรับความรู้สึกอยู่ใน `T`   `js/flight.js` การบินของลูก   `js/bot.js` บอทและครูฝึก   `js/assist.js` เดินกลับกลางคอร์ตเอง
- `js/scene.js` โรงยิม สนาม กล้อง (ขนาดจริงเป็นเมตร)   `js/moves.js` ท่าตามเวลา (0 = โดนลูก)   `js/rig.js` เลือกท่า ก้าวเท้า ข้อต่อ   `js/body.js` โมเดลและสี   `js/input.js` `js/sound.js` `js/main.js`
- ทดสอบ: `node --test test/*.mjs`   สมดุล: `tools/all.sh 6`   เปิดเล่น: เสิร์ฟโฟลเดอร์นี้ด้วยเว็บเซิร์ฟเวอร์ใดก็ได้
- โมเดล: VRoid Studio sample ของ VRoid Project สัญญา CC0 (https://opengameart.org/content/vroid-studio-cc0-models) แปลงด้วย `tools/model/bake.py` เป็น `assets/player.*`
- ความเร็วลูก: ทุกแบบใช้เวลาจริง ยกเว้นลูกตบที่เล่นที่ 80% (`T.smashRate`)   วัดด้วย `node tools/speeds.mjs`
