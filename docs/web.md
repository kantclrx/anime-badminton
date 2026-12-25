# เอาเกมขึ้นเว็บ (Cloudflare แผนฟรี)
ทำครั้งเดียว หลังจากนั้นทุกครั้งที่โค้ดเข้า `main` เว็บจะอัปเดตเอง ใช้บัญชี Cloudflare เดิมได้ แต่ต้องเป็น**โปรเจกต์ใหม่แยกจากเกมอื่น**

**ก่อนเริ่ม:** เปิดหน้า repo บน GitHub สาขา `main` ต้องเห็นไฟล์ `wrangler.jsonc`

1. เข้า https://dash.cloudflare.com แล้วเลือก **Workers & Pages** > **Create application** > **GitHub**
2. เลือก repo `anime-badminton`   ไม่เห็นในรายการ: GitHub > Settings > Applications > Cloudflare > Configure แล้วเพิ่ม repo นี้
3. ใส่ชื่อโปรเจกต์ `anime-badminton` (ต้องสะกดตรงนี้เป๊ะ)   Production branch `main`   Build command เว้นว่าง   Deploy command `npx wrangler deploy`   ช่องอื่นปล่อยตามเดิม
4. กด **Save and Deploy** รอ 1-3 นาที จะได้ที่อยู่ `https://anime-badminton.<ชื่อของคุณ>.workers.dev`
5. **Settings > Build > Branch control** เอาเครื่องหมายหน้า **Enable Preview Builds** ออก

**เว็บไม่อัปเดตหลังโค้ดเข้า `main`:** ดู **Settings > Build** ว่าต่อ repo นี้อยู่และ Production branch เป็น `main` แล้วดูประวัติ build ว่ามีอันไหนล้มเหลว   การต่อ repo ใหม่ไม่ได้ดึงโค้ดล่าสุดให้เอง ต้องมีโค้ดเข้า `main` อีกครั้ง

ไม่ต้องให้รหัสหรือกุญแจกับใคร   ถ้ามีหน้าไหนขอบัตรหรือให้เลือกแผน $5 **ให้หยุดแล้วถามก่อน** เกมนี้ไม่ต้องใช้แผนเสียเงิน

## เล่น
เปิดที่อยู่เว็บ > **Play a friend** > **Send the link** > เพื่อนเปิดลิงก์ > ทั้งคู่กด **Ready**
ตัวเลข ms ใต้คะแนน = เวลาเน็ตไปกลับ   ต่ำกว่า 160 ดี   เกิน 240 เริ่มเห็นลูกของเพื่อนเปลี่ยนทางกลางอากาศบ้าง (วัดด้วย `node tools/lag.mjs`)

## ฟรีได้แค่ไหน
โควตาฟรีเล่นได้รวมราว 9 ชั่วโมงต่อวัน (ประมาณจากเกมต่อสู้ที่ส่งข้อมูลถี่เท่ากัน) และ**ใช้โควตาร่วมกับทุกเกมในบัญชีเดียวกัน**   เล่นกับบอทไม่กินโควตา
พอเต็มไม่มีการเก็บเงิน แค่เข้าห้องไม่ได้จนถึง 7 โมงเช้าเวลาไทย

## ลองในเครื่อง
`npm i ws` ไว้นอก repo แล้ว `NODE_PATH=<ที่ลง ws>/node_modules PORT=8130 node server/node.mjs`   เติม `?dev&auto` ให้บอทเล่นแทนนิ้วเรา
