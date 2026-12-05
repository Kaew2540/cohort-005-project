# ส่ง Notification ให้ขึ้นในแอปทันทีด้วยวิธีไหน

ตอบคำถามใน [ส่ง Notification ให้ขึ้นในแอปทันทีด้วยวิธีไหน](https://github.com/Kaew2540/cohort-005-project/issues/36) ข้อมูลตรวจเมื่อ 6 ธันวาคม 2026 จากเอกสารต้นทาง (React Router, MDN, มาตรฐาน HTML, OneSignal) และจากโค้ดของแพ็กเกจรุ่นที่ Cadence ใช้อยู่ (`react-router` / `@react-router/serve` 8.3.0)

**ยังไม่ได้ลองรันจริง** ทุกข้อเกี่ยวกับการส่งข้อมูลทีละชิ้น (streaming) ใน Cadence มาจากการอ่านโค้ดของ React Router ไม่ได้มาจากเอกสาร เพราะหน้า [Resource Routes](https://reactrouter.com/how-to/resource-routes) ไม่พูดถึง streaming หรือ server-sent events เลย

สิ่งที่ตัดสินไปแล้วและใช้เป็นเงื่อนไข:

- [หน้าตา Notifications ในแอป](https://github.com/Kaew2540/cohort-005-project/issues/27): Notification ใหม่ "ขึ้นทันทีขณะที่เปิด Cadence อยู่" ตัวเลขบนกระดิ่งเพิ่ม และถ้ากล่องเปิดอยู่ รายการใหม่ก็ขึ้นด้วย
- [เลือก third party สำหรับ Notifications](https://github.com/Kaew2540/cohort-005-project/issues/24): Cadence เก็บและแสดงรายการ Notification เอง OneSignal ใช้ส่ง Push Notification เท่านั้น และ Cadence อาจแก้หรือลบ Notification ที่ส่งไปแล้ว
- [ADR 0006](../adr/0006-one-sqlite-file-through-drizzle.md): Cadence รันเป็น process เดียว ข้อมูลอยู่ใน SQLite ไฟล์เดียว และรันหลายเครื่องพร้อมกันไม่ได้

## คำแนะนำ

**แนะนำ: Server-Sent Events (SSE) จาก resource route บนเซิร์ฟเวอร์เดิม** คือหน้าเว็บเปิดสายรับข้อมูลทางเดียวค้างไว้ เมื่อมี Notification ใหม่ เซิร์ฟเวอร์ส่งแค่สัญญาณสั้นๆ ว่า "รายการของคุณเปลี่ยนแล้ว" แล้วหน้าเว็บโหลดรายการใหม่จากฐานข้อมูลเอง

- ไม่ต้องเปลี่ยนเซิร์ฟเวอร์ `react-router-serve` ที่ใช้อยู่
- เบราว์เซอร์ต่อสายใหม่เองเมื่อหลุด (มีข้อยกเว้น ดูหัวข้อ "การเชื่อมต่อหลุด")
- เพราะ Cadence มี process เดียว ตัวกระจายข่าวในหน่วยความจำ (เช่น `EventEmitter` ของ Node) ก็พอ ไม่ต้องมี Redis หรือ sticky session
- **ต้องจัดการเรื่องหลายแท็บ** ไม่อย่างนั้นเปิด Cadence 6 แท็บแล้วทั้งเว็บจะค้าง (ดูหัวข้อ "เปิดหลายแท็บ") วิธีที่แนะนำคือให้เฉพาะแท็บที่ผู้ใช้กำลังดูอยู่เปิดสายไว้ แท็บที่ถูกซ่อนปิดสาย และโหลดรายการใหม่ทันทีที่ผู้ใช้กลับมาที่แท็บนั้น

**อันดับสอง: ถามเซิร์ฟเวอร์เป็นระยะ (polling)** หน้าเว็บโหลดรายการ Notification ทุก 15–30 วินาที และทุกครั้งที่ผู้ใช้กลับมาที่แท็บ ทำง่ายที่สุดและพังยากที่สุด แต่ไม่ "ทันที" ตามที่ตัดสินไว้ใน [หน้าตา Notifications ในแอป](https://github.com/Kaew2540/cohort-005-project/issues/27) ช้าได้สูงสุดเท่ากับรอบที่ตั้งไว้

**ไม่แนะนำ:**

- **WebSocket** ต้องเลิกใช้ `react-router-serve` แล้วเขียนเซิร์ฟเวอร์เอง ต้องเพิ่มไลบรารี และต้องเขียนการต่อสายใหม่เอง ทั้งที่งานนี้ส่งข้อมูลทางเดียว
- **OneSignal** ส่งถึงหน้าเว็บได้เฉพาะคนที่อนุญาต Push Notification แล้ว และ Notification หลายประเภทตัดสินไว้แล้วว่าไม่เป็น Push Notification จึงใช้เป็นทางหลักไม่ได้

## เทียบสรุป

| | SSE (แนะนำ) | Polling | WebSocket | OneSignal |
| --- | --- | --- | --- | --- |
| เร็วแค่ไหน | ทันที | ช้าสุดเท่ารอบที่ตั้ง | ทันที | ทันที เฉพาะคนที่อนุญาต Push Notification |
| ต้องเปลี่ยนเซิร์ฟเวอร์ไหม | ไม่ต้อง | ไม่ต้อง | ต้องเขียนเซิร์ฟเวอร์เอง | ไม่ต้อง |
| ต้องมีตัวกระจายข่าวในเซิร์ฟเวอร์ไหม | ต้อง (ในหน่วยความจำพอ) | ไม่ต้อง | ต้อง (ในหน่วยความจำพอ) | ไม่ต้อง แต่ต้องเรียก API ของ OneSignal |
| หลายแท็บ | ต้องจัดการ ไม่งั้นเว็บค้างที่ 6 แท็บ | แต่ละแท็บถามเอง ไม่ค้าง แต่คำขอเพิ่มตามจำนวนแท็บ | แต่ละแท็บต่อสายเอง | ยิงทุกแท็บที่เปิด OneSignal อยู่ |
| สายหลุดแล้วต่อเองไหม | ต่อเอง ยกเว้นเซิร์ฟเวอร์ตอบผิดพลาด | ไม่มีสายให้หลุด รอบถัดไปก็ได้ข้อมูล | ไม่ต่อเอง ต้องเขียนเอง | OneSignal จัดการเอง |

## 1. SSE จาก resource route

### ทำงานอย่างไร

[Resource route](https://reactrouter.com/how-to/resource-routes) คือไฟล์ route ที่มี `loader` แต่ไม่มี component และคืน `Response` เองได้ ถ้าคืน `Response` ที่ body เป็น `ReadableStream` และ `Content-Type: text/event-stream` หน้าเว็บก็เปิดด้วย [`EventSource`](https://developer.mozilla.org/en-US/docs/Web/API/EventSource) ได้

โค้ดของ React Router 8.3.0 ส่ง stream แบบนี้ออกไปทีละชิ้นได้ทั้งตอนรันจริงและตอนพัฒนา:

- **ตอนรันจริง (`npm start`)** `react-router-serve` ใส่ `compression()` ไว้หน้าทุกคำขอ ([cli.ts บรรทัด 195](https://github.com/remix-run/react-router/blob/react-router@8.3.0/packages/react-router-serve/cli.ts#L195)) ซึ่งปกติจะกักข้อมูลไว้บีบอัด ทำให้ SSE ไม่ถึงหน้าเว็บ เว้นแต่จะเรียก `res.flush()` ([README ของ compression](https://github.com/expressjs/compression/blob/v1.8.1/README.md#server-sent-events)) แต่ตัวแปลงของ React Router เรียก `flush()` ให้หลังเขียนแต่ละชิ้นอยู่แล้ว ([stream.ts บรรทัด 26–27](https://github.com/remix-run/react-router/blob/react-router@8.3.0/packages/react-router-node/stream.ts#L26-L27)) และส่ง header ออกไปก่อนทันทีเมื่อเป็น `text/event-stream` ([server.ts บรรทัด 151](https://github.com/remix-run/react-router/blob/react-router@8.3.0/packages/react-router-express/server.ts#L151))
- **ตอนพัฒนา (`npm run dev`)** dev server ของ React Router ส่ง response ผ่าน `sendResponse` ([vite.js บรรทัด 1660](https://unpkg.com/@react-router/dev@8.3.0/dist/vite.js)) ซึ่งเขียนแต่ละชิ้นออกไปตามที่อ่านได้ ([request-listener.js บรรทัด 222 เป็นต้นไป](https://unpkg.com/@remix-run/node-fetch-server@0.13.3/dist/lib/request-listener.js))
- **ปิดแท็บแล้วเซิร์ฟเวอร์รู้** เมื่อสายปิด ตัวแปลงจะยกเลิก `request.signal` ([server.ts บรรทัด 124](https://github.com/remix-run/react-router/blob/react-router@8.3.0/packages/react-router-express/server.ts#L124), ตอนพัฒนาที่ [request-listener.js บรรทัด 175](https://unpkg.com/@remix-run/node-fetch-server@0.13.3/dist/lib/request-listener.js)) loader จึงใช้ `request.signal` ถอนตัวออกจากตัวกระจายข่าวได้

### Cadence ต้องเตรียมอะไร

1. **resource route ใหม่** เช่น `/api/notifications/stream` ที่อ่านผู้ใช้จาก session เหมือน loader อื่น แล้วคืน stream ที่ส่งสัญญาณ "รายการเปลี่ยน" ให้ผู้ใช้คนนั้น
2. **ตัวกระจายข่าวในหน่วยความจำ** เช่น `EventEmitter` ระดับ module ที่ทุกจุดที่สร้าง แก้ หรือลบ Notification เรียก `emit(userId)` ไม่ต้องมี Redis หรือ sticky session เพราะ [ADR 0006](../adr/0006-one-sqlite-file-through-drizzle.md) กำหนดให้มี process เดียว ข้อควรระวังตอนพัฒนา: ถ้า dev server โหลด module ใหม่หลังแก้โค้ด อาจได้ตัวกระจายข่าวสองตัวที่ไม่รู้จักกัน จึงควรเก็บไว้บน `globalThis` (ยังไม่ได้ทดลอง)
3. **ส่งสัญญาณ ไม่ส่งตัว Notification** เมื่อได้สัญญาณ หน้าเว็บโหลดรายการใหม่จาก loader ของกระดิ่ง วิธีนี้ครอบคลุมทุกกรณีด้วยโค้ดชุดเดียว:
   - Notification ถูกแก้หรือลบ (ซึ่ง [เลือก third party สำหรับ Notifications](https://github.com/Kaew2540/cohort-005-project/issues/24) คาดไว้แล้ว)
   - กด "Mark all as read" ในแท็บหนึ่ง แล้วอีกแท็บต้องเปลี่ยนตาม
   - ข่าวที่พลาดไปตอนสายหลุด เพราะทุกครั้งที่ต่อสายสำเร็จ (`open`) ก็โหลดรายการใหม่หนึ่งครั้ง ไม่ต้องใช้ `Last-Event-ID` เล่นย้อน
4. **ส่งบรรทัดว่าง (comment) ทุก ~15 วินาที** มาตรฐาน HTML เตือนว่า proxy บางตัวตัดสายที่เงียบนาน และแนะนำให้ส่งบรรทัดที่ขึ้นต้นด้วย `:` ทุก 15 วินาทีหรือราวนั้น ([HTML Standard §9.2.7](https://html.spec.whatwg.org/multipage/server-sent-events.html#authoring-notes))
5. **ใส่ `Cache-Control: no-cache`** ตามตัวอย่างใน [README ของ compression](https://github.com/expressjs/compression/blob/v1.8.1/README.md#server-sent-events)
6. **จัดการหลายแท็บ** (หัวข้อถัดไป)
7. **เมื่อสลับผู้ใช้ในแผง DevUI** ต้องปิดสายเดิมแล้วเปิดใหม่ เพราะสายผูกกับผู้ใช้ตอนที่เปิด

### งานที่เกิดนอก process ของเซิร์ฟเวอร์

ตัวกระจายข่าวในหน่วยความจำได้ยินเฉพาะงานที่รันใน process เดียวกับเซิร์ฟเวอร์ ทุกเหตุการณ์ใน [เหตุการณ์ไหนแจ้งใคร และอันไหนเด้งเข้ามือถือ](https://github.com/Kaew2540/cohort-005-project/issues/25) เกิดจากการกดในหน้าเว็บ (action) จึงอยู่ใน process เดียวกันอยู่แล้ว

ข้อยกเว้นคือ Study Reminder ที่ [เตือนนักเรียนที่หายไป: เมื่อไรและบ่อยแค่ไหน](https://github.com/Kaew2540/cohort-005-project/issues/26) ตัดสินให้เช็กทุกวันตอนหนึ่งทุ่ม และตอนนี้ Cadence ยังไม่มีงานที่ทำตามเวลา

- ถ้างานนี้รันในเซิร์ฟเวอร์ (เช่นตั้งเวลาใน process) ก็ใช้ตัวกระจายข่าวเดียวกันได้เลย
- ถ้ารันเป็นสคริปต์แยก (เช่น `tsx scripts/...` จาก cron) หน้าที่เปิดอยู่จะไม่ได้ยิน สคริปต์ต้องเรียก endpoint ภายในของเซิร์ฟเวอร์ให้ส่งสัญญาณแทน หรือยอมให้ Study Reminder ขึ้นเมื่อหน้าเว็บโหลดรายการครั้งถัดไป (เปลี่ยนหน้า กลับมาที่แท็บ หรือต่อสายใหม่)

## 2. เปิดหลายแท็บ

### ปัญหา: เบราว์เซอร์เปิดสายไปเว็บเดียวกันได้แค่ 6 สาย

MDN เตือนว่าถ้าไม่ได้ใช้ HTTP/2 แต่ละเบราว์เซอร์เปิดสายไปโดเมนเดียวกันได้แค่ 6 สาย นับรวมทุกแท็บ และ Chrome กับ Firefox ตัดสินว่าจะไม่แก้ ส่วน HTTP/2 ปกติได้ 100 สาย ([MDN EventSource](https://developer.mozilla.org/en-US/docs/Web/API/EventSource))

Cadence ตอนนี้เป็น HTTP/1.1: `react-router-serve` เรียก `app.listen` ของ Express ([cli.ts บรรทัด 224](https://github.com/remix-run/react-router/blob/react-router@8.3.0/packages/react-router-serve/cli.ts#L224)) ซึ่งสร้างเซิร์ฟเวอร์ด้วย `http.createServer` ([application.js บรรทัด 599](https://github.com/expressjs/express/blob/v5.2.1/lib/application.js#L599)) จะได้ HTTP/2 ก็ต่อเมื่อที่ที่เราจะเอา Cadence ขึ้นมี proxy ที่พูด HTTP/2 อยู่ข้างหน้า ซึ่งในโปรเจกต์ยังไม่ได้เลือก

6 สายนี้ใช้ร่วมกับคำขออื่นทั้งหมดของเว็บ ตัวอย่าง: Student เปิดบทเรียน 6 แท็บ ทุกแท็บถือสาย SSE ไว้ พอเปิดแท็บที่ 7 หน้าเว็บจะโหลดไม่ขึ้น และกดอะไรในแท็บเดิมก็ค้าง เพราะไม่เหลือสายให้ใช้

### ทางแก้ (เลือกหนึ่ง)

| ทางแก้ | ทำอย่างไร | ข้อดี | ข้อเสีย |
| --- | --- | --- | --- |
| **ก. เปิดสายเฉพาะแท็บที่กำลังดู (แนะนำ)** | ฟัง [`visibilitychange`](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event) ปิดสายเมื่อแท็บถูกซ่อน เปิดใหม่และโหลดรายการทันทีเมื่อกลับมา | โค้ดน้อย และลดจำนวนสายที่เซิร์ฟเวอร์ต้องถือ | แท็บที่ซ่อนอยู่ไม่อัปเดต แต่อัปเดตทันทีที่ผู้ใช้กลับไปดู ผู้ใช้จึงไม่เห็นความต่าง ยกเว้นวางหลายหน้าต่างเปิดพร้อมกันเกิน 6 หน้าต่าง |
| **ข. แท็บเดียวถือสาย แล้วบอกแท็บอื่น** | ใช้ [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) เลือกแท็บเดียวให้เปิดสาย แล้วส่งต่อด้วย [BroadcastChannel](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API) เมื่อแท็บนั้นปิด lock จะถูกปล่อย ([Web Locks §2.6](https://w3c.github.io/web-locks/#termination-of-locks)) แท็บอื่นก็รับหน้าที่แทน | ทุกแท็บอัปเดตทันทีแม้ซ่อนอยู่ ใช้แค่ 1 สายต่อเบราว์เซอร์ | โค้ดฝั่งหน้าเว็บมากขึ้นและทดสอบยากขึ้น |
| **ค. ใช้ HTTP/2** | ให้ proxy หน้าเซิร์ฟเวอร์พูด HTTP/2 | ไม่ต้องเขียนโค้ดเพิ่ม | ขึ้นกับที่ที่จะเอาเว็บขึ้น ซึ่งยังไม่ได้เลือก และตอนพัฒนาบนเครื่องยังเป็น HTTP/1.1 |

แนะนำ **ก** เพราะตรงกับที่ตัดสินไว้ ("ขึ้นทันทีขณะที่เปิด Cadence อยู่") จากมุมผู้ใช้ และถ้าวันหนึ่งต้องการให้แท็บที่ซ่อนอยู่อัปเดตด้วย ค่อยเปลี่ยนเป็น **ข** ได้โดยไม่ต้องแก้ฝั่งเซิร์ฟเวอร์

### วิธีอื่นกับหลายแท็บ

- **Polling** แต่ละแท็บถามเอง ไม่ถือสายค้าง จึงไม่ติดเพดาน 6 สาย แต่จำนวนคำขอเพิ่มตามจำนวนแท็บ เช่น มี 200 แท็บเปิดอยู่ ถามทุก 10 วินาที เท่ากับ 20 คำขอต่อวินาที ซึ่งลดได้ด้วยการหยุดถามเมื่อแท็บถูกซ่อน
- **WebSocket** แต่ละแท็บต่อสายของตัวเอง คำเตือนเรื่อง 6 สายของ MDN เขียนไว้สำหรับ SSE ผมหาเอกสารต้นทางเรื่องเพดานจำนวน WebSocket ต่อเว็บไม่พบ
- **OneSignal** เอกสารบอกว่าถ้าเปิดเว็บไว้หลายแท็บ event `foregroundWillDisplay` จะยิงในทุกหน้าที่ OneSignal ทำงานอยู่ ([OneSignal Web SDK](https://documentation.onesignal.com/docs/en/web-sdk-reference))

## 3. การเชื่อมต่อหลุด

| วิธี | ต่อเองไหม | รายละเอียด |
| --- | --- | --- |
| **SSE** | ต่อเอง ยกเว้นบางกรณี | เบราว์เซอร์รอสักครู่แล้วต่อใหม่เอง ระยะรอเริ่มต้น "น่าจะราวไม่กี่วินาที" และเซิร์ฟเวอร์เปลี่ยนได้ด้วยฟิลด์ `retry` ([HTML Standard §9.2.3, §9.2.6](https://html.spec.whatwg.org/multipage/server-sent-events.html#sse-processing-model)) **แต่** ถ้าเซิร์ฟเวอร์ตอบสถานะที่ไม่ใช่ 200 หรือ Content-Type ผิด เบราว์เซอร์จะเลิกต่อถาวร ([HTML Standard §9.2.2–9.2.3](https://html.spec.whatwg.org/multipage/server-sent-events.html#the-eventsource-interface)) เช่น ตอบ 401 เพราะยังไม่ได้เลือกผู้ใช้ หรือ proxy ตอบ 502 ตอนเซิร์ฟเวอร์กำลังรีสตาร์ต โค้ดหน้าเว็บจึงต้องดู `error` ที่ทำให้ `readyState` เป็น `CLOSED` แล้วสร้าง `EventSource` ใหม่เองโดยรอนานขึ้นเรื่อยๆ |
| **Polling** | ไม่มีสายให้หลุด | ถ้ารอบไหนพลาด รอบถัดไปก็ได้ข้อมูลเอง |
| **WebSocket** | ไม่ต่อเอง | ต้องเขียนเอง และมาตรฐาน WebSocket ให้หน่วงเวลาแบบสุ่มก่อนต่อครั้งแรก (เช่น 0–5 วินาที) แล้วรอนานขึ้นเรื่อยๆ เพื่อไม่ให้ทุกคนต่อพร้อมกันจนเซิร์ฟเวอร์ล่ม ([RFC 6455 §7.2.3](https://www.rfc-editor.org/rfc/rfc6455#section-7.2.3)) |
| **OneSignal** | OneSignal จัดการ | ข้อความวิ่งผ่านระบบ push ของเบราว์เซอร์ ไม่ได้วิ่งผ่านสายของ Cadence |

ไม่ว่าวิธีไหน ข่าวที่เกิดระหว่างสายหลุดจะไม่หาย เพราะรายการอยู่ในฐานข้อมูลของ Cadence และหน้าเว็บโหลดใหม่เมื่อต่อสายได้ (ข้อ 3 ใน "Cadence ต้องเตรียมอะไร")

## 4. Polling ด้วย React Router

[`useRevalidator`](https://reactrouter.com/api/hooks/useRevalidator) มีไว้สำหรับ "โหลดข้อมูลของหน้าใหม่ด้วยเหตุผลอื่นนอกจากการแก้ข้อมูล เช่น เมื่อหน้าต่างได้ focus หรือถามเป็นระยะ" แต่เอกสารไม่ได้บอกว่า `revalidate()` โหลด loader ไหนบ้าง จึงไม่แนะนำให้ใช้ถามเป็นระยะ เพราะอาจโหลดข้อมูลทั้งหน้าใหม่ทุกรอบ

ทางที่ควบคุมได้ชัดกว่าคือให้กระดิ่งใช้ `useFetcher` โหลดจาก route ที่คืนแค่รายการ Notification แล้วตั้งเวลาเรียก `fetcher.load()` ซ้ำ รวมถึงเรียกทันทีเมื่อแท็บกลับมาให้เห็น วิธีเดียวกันนี้ใช้กับ SSE ได้ด้วย: เมื่อได้สัญญาณก็เรียก `fetcher.load()`

ไม่ต้องเปลี่ยนเซิร์ฟเวอร์และไม่ต้องมีตัวกระจายข่าว และถ้าวันหนึ่ง Cadence รันหลายเครื่อง polling ก็ใช้ได้ทันที แต่ ADR 0006 กำหนดว่าทำแบบนั้นไม่ได้อยู่แล้ว

## 5. WebSocket

- **React Router ไม่มี API สำหรับ WebSocket** ต้องเลิกใช้ `@react-router/serve` แล้วเขียนเซิร์ฟเวอร์ Express เอง ตามขั้นตอนใน [เอกสาร adapter ของ React Router 8.3.0](https://reactrouter.com/8.3.0/api/other-api/adapter) ทั้งสคริปต์ `dev` และ `start` จะเปลี่ยนไปรัน `server.js` ของเราเอง เอกสารหน้านี้ไม่พูดถึง WebSocket
- **Node มีแค่ฝั่ง client** `WebSocket` ใน Node 22 เป็นตัว client แบบเดียวกับเบราว์เซอร์ ([Node.js globals](https://nodejs.org/docs/latest-v22.x/api/globals.html#websocket)) ฝั่งเซิร์ฟเวอร์ต้องเพิ่มไลบรารีเช่น `ws`
- **ต้องอ่าน session เอง** คำขอ WebSocket ไม่ผ่าน loader จึงต้องอ่าน cookie และหาผู้ใช้จากคำขอ upgrade เอง
- **ต่อสายใหม่ต้องเขียนเอง** (ตารางในข้อ 3)
- **ไม่มี backpressure** MDN เตือนว่าถ้าข้อความมาเร็วกว่าที่หน้าเว็บประมวลผลทัน หน่วยความจำจะเต็ม ([MDN WebSocket](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)) ซึ่งไม่น่าเป็นปัญหากับ Notification
- ข้อดีเดียวคือส่งได้สองทาง ซึ่งงานนี้ไม่ต้องใช้ หน้าเว็บส่งข้อมูลกลับด้วย action ตามปกติได้อยู่แล้ว

## 6. OneSignal

**ส่งถึงหน้าที่เปิดอยู่ได้ แต่ใช้เป็นทางหลักไม่ได้**

- Web SDK มี event `foregroundWillDisplay` ที่ "เกิดก่อน notification แสดง" และยิงในหน้าเว็บ ([OneSignal Web SDK](https://documentation.onesignal.com/docs/en/web-sdk-reference)) เอกสารไม่ได้บอกว่ายิงเฉพาะตอนเว็บเปิดอยู่หรือมี focus หรือไม่
- event นี้มาพร้อมกับ Push Notification เท่านั้น ซึ่งต้องได้สิทธิ์จากหน้าต่างขออนุญาตของเบราว์เซอร์ก่อน ถ้าผู้ใช้ไม่อนุญาตก็ไม่มี subscription ([OneSignal Web SDK](https://documentation.onesignal.com/docs/en/web-sdk-reference)) และบน iPhone ต้องเพิ่มเว็บลงหน้าจอโฮมก่อน (ผลค้นคว้าเดิมใน [เลือก third party สำหรับ Notifications](https://github.com/Kaew2540/cohort-005-project/issues/24) และผลทดลองใน [ทดลองส่ง Push Notification เข้ามือถือจริง](https://github.com/Kaew2540/cohort-005-project/issues/29))
- [เหตุการณ์ไหนแจ้งใคร และอันไหนเด้งเข้ามือถือ](https://github.com/Kaew2540/cohort-005-project/issues/25) ตัดสินแล้วว่าหลายเหตุการณ์ไม่เป็น Push Notification เช่น บทเรียนใหม่ หรือ Student คนอื่นตอบ Question OneSignal จึงไม่ได้ส่งอะไรมาเลยสำหรับเหตุการณ์เหล่านี้
- In-App Messages ของ OneSignal ไม่ใช่ทางเลือก เพราะ "ใช้ได้เฉพาะแอปมือถือที่ติดตั้ง OneSignal mobile SDK" และดึงข้อมูลตอนเริ่ม session ไม่ได้ส่งทันที ([OneSignal In-App Messages](https://documentation.onesignal.com/docs/en/in-app-messages-setup))

ถ้าอยากใช้ในอนาคต ใช้ได้แค่เป็นตัวเสริม คือเมื่อ `foregroundWillDisplay` ยิงก็ให้กระดิ่งโหลดรายการใหม่ แต่ SSE ทำหน้าที่นี้อยู่แล้ว จึงไม่จำเป็น

## สิ่งที่ยังไม่ได้พิสูจน์

- ยังไม่ได้รัน SSE ใน Cadence จริงทั้งตอนพัฒนาและตอนรันจริง ทุกข้อในหัวข้อ 1 มาจากการอ่านโค้ด
- ถ้าที่ที่เอา Cadence ขึ้นมี proxy อยู่ข้างหน้า proxy อาจกักข้อมูลไว้ก่อนส่ง ต้องตรวจตอนเลือกที่ (ผมไม่ได้หาเอกสารเรื่องนี้ เพราะยังไม่รู้ว่าจะใช้อะไร)
- เรื่องตัวกระจายข่าวซ้ำสองตัวตอนพัฒนายังเป็นการคาดการณ์ ไม่ได้ทดลอง
