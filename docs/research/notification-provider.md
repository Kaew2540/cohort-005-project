# เลือกบริการส่ง Notifications ของ Cadence

ตอบคำถามใน [issue #24](https://github.com/Kaew2540/cohort-005-project/issues/24) ข้อมูลตรวจเมื่อ 4 ธันวาคม 2026 จากเอกสารและหน้าราคาของผู้ให้บริการเอง ยังไม่ได้สมัครใช้หรือทดลองส่งจริงกับเจ้าไหน

## คำแนะนำ

**แนะนำ: SuprSend** เพราะมีทั้งรายการแจ้งเตือนในแอป การเด้งเข้ามือถือผ่านเบราว์เซอร์ และการตั้งเวลาส่งที่ยกเลิกได้ โดยไม่ต้องเปิดบัญชี Firebase เพิ่ม และโควตาฟรี 10,000 ข้อความต่อเดือนพอสำหรับช่วงเริ่มต้น (MagicBell มีของคล้ายกัน แต่ฟรีแค่ 1,000)

**อันดับสอง: OneSignal และให้ Cadence เก็บรายการแจ้งเตือนในแอปเอง** เจ้านี้มีคู่มือสำหรับ iPhone ชัดเจนที่สุด และยังฟรีแม้โตขึ้น 10 เท่า แต่เราต้องสร้างรายการในแอปและการขึ้นทันทีเอง

**ก่อนตัดสินใจ ควรลองกับ iPhone จริงหนึ่งเครื่อง** เอกสารของ SuprSend ไม่ได้พูดถึง iPhone เลย ผมอ่านโค้ดของเขาแล้ว ([ส่วนขออนุญาต](https://cdn.jsdelivr.net/npm/@suprsend/web-sdk@5.5.0/dist/es/index.js), [ส่วนรับข้อความ](https://cdn.jsdelivr.net/npm/@suprsend/web-sdk@4.0.0/public/serviceworker.js)) เขาใช้วิธีมาตรฐานที่ [Apple รองรับ](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers) จึงน่าจะใช้ได้ แต่ยังไม่มีหลักฐานว่าใช้ได้จริง ถ้าลองแล้วไม่เด้ง ให้ใช้อันดับสอง

ตอนลอง ให้ตั้งเวลาส่งล่วงหน้า 7 วันในแพ็กเกจฟรีดูด้วย ถ้าตั้งไม่ได้ ให้ Cadence เช็กเองวันละครั้งแทน (ดูหัวข้อ "เตือนนักเรียนที่หายไป 7 วัน")

## การเด้งเข้ามือถือทำได้แค่ไหน

เรื่องนี้เหมือนกันทุกเจ้า เพราะเป็นข้อจำกัดของมือถือ

| | Android | iPhone |
| --- | --- | --- |
| ต้องเพิ่มเว็บลงหน้าจอโฮมไหม | ไม่ต้อง ข้อมูลของ MDN ไม่มีเงื่อนไขนี้สำหรับ Chrome, Firefox และ Samsung Internet ([MDN](https://github.com/mdn/browser-compat-data/blob/main/api/PushManager.json)) | **ต้อง** เปิดเว็บใน Safari เฉยๆ รับไม่ได้ ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)) |
| รุ่นขั้นต่ำ | Chrome 42 ขึ้นไป ([MDN](https://github.com/mdn/browser-compat-data/blob/main/api/PushManager.json)) | iOS 16.4 ขึ้นไป ([Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)) |
| ขออนุญาตอย่างไร | ให้กดปุ่มก่อนเช่นกัน จะได้ใช้วิธีเดียวกันทั้งสองระบบ | ผู้ใช้ต้องกดปุ่มเอง ขอตอนเปิดหน้าไม่ได้ ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)) |

ตัวอย่าง: นักเรียนใช้ iPhone และเข้า Cadence ผ่าน Safari เขาต้องกด Share → Add to Home Screen เปิด Cadence จากไอคอนใหม่ แล้วกดปุ่ม "เปิดการแจ้งเตือน" ถ้าไม่ทำ เขาจะเห็น Notification เฉพาะในแอป iPhone ไม่มีปุ่มติดตั้งให้เว็บเรียกขึ้นมาเอง เราจึงต้องมีคำแนะนำให้ผู้ใช้ทำตาม ([OneSignal](https://documentation.onesignal.com/docs/en/web-push-for-ios))

**สิ่งที่ Cadence ต้องเตรียม** (ตอนนี้ในโปรเจกต์ยังไม่มีสามข้อแรก)

1. ไฟล์ manifest ที่บอกชื่อและไอคอนของเว็บ และตั้ง `display` เป็น `standalone` ซึ่ง iOS 16.4–18 บังคับ ส่วน iOS 26 เปิดเป็นเว็บแอปให้เองอยู่แล้ว ([OneSignal](https://documentation.onesignal.com/docs/en/web-push-for-ios), [WebKit](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/))
2. ไอคอนแบบ PNG ขนาด 192 และ 512 (ตอนนี้มีแค่ `favicon.svg`)
3. service worker คือไฟล์เล็กๆ ที่รับข้อความแม้ไม่ได้เปิดเว็บ ต้องแสดงข้อความทุกครั้งที่ได้รับ ไม่อย่างนั้น Safari จะถอนสิทธิ์ ([Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers))
4. ปุ่มเปิดการแจ้งเตือน และหน้าสอนเพิ่มลงหน้าจอโฮมสำหรับ iPhone
5. เว็บต้องเป็น HTTPS ([OneSignal](https://documentation.onesignal.com/docs/en/web-push-setup))

ไม่ต้องสมัคร Apple Developer Program ([Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers))

**ข้อจำกัดตามประเทศ**

- **สหภาพยุโรป:** Apple เคยจะปิดเว็บแอปบนหน้าจอโฮม แล้วประกาศกลับมาให้ใช้ต่อเมื่อมีนาคม 2024 ([MacRumors อ้างคำประกาศของ Apple](https://www.macrumors.com/2024/03/01/apple-walks-back-decision-to-disable-eu-web-apps/)) หน้าเว็บ Apple ปัจจุบันไม่พูดถึงเรื่องนี้แล้ว และผมเปิดสำเนาเก่าไม่ได้ จึงยืนยันจากต้นทางไม่ได้ ส่วน[บทความของ SuprSend](https://www.suprsend.com/post/web-push-notifications-production-architecture) ยังบอกว่าใช้ในยุโรปไม่ได้ ซึ่งขัดกับประกาศนี้
- **จีนแผ่นดินใหญ่:** Chrome ส่งผ่านบริการของ Google ([web.dev](https://web.dev/articles/push-notifications-faq)) มือถือ Android ที่เข้าบริการ Google ไม่ได้จึงอาจไม่ได้รับ ผมหาเอกสารยืนยันเรื่องนี้ไม่พบ
- **ประเทศไทย:** ไม่พบข้อจำกัดเฉพาะ

## เทียบตามเกณฑ์ใน issue

ตัวเลขในหัวตารางคือข้อในเกณฑ์ ข้อ 5 (ราคา) อยู่ในตารางถัดไป

| บริการ | 1. รายการในแอป + React | 2. เด้งเข้ามือถือจากเว็บ | 3. ตั้งเวลาและยกเลิก | 4. ขึ้นทันที | 6. SDK สำหรับ Node |
| --- | --- | --- | --- | --- | --- |
| **SuprSend** | [มี](https://docs.suprsend.com/docs/react-in-app-feed) แพ็กเกจฟรีมีโลโก้ SuprSend ไม่พบว่าเก็บย้อนหลังนานเท่าไร | [มีในตัว](https://docs.suprsend.com/docs/react-webpush) เอกสารไม่พูดถึง iPhone | [ตั้งเวลา](https://docs.suprsend.com/docs/delay) และ[ยกเลิก](https://docs.suprsend.com/reference/cancel-workflow)ได้ ไม่พบเพดานจำนวนวัน | [ได้](https://docs.suprsend.com/docs/inbox-overview) | [มี](https://docs.suprsend.com/docs/integrate-node-sdk) |
| **OneSignal + รายการของ Cadence** | ต้องสร้างเอง [ตัวอย่างของ OneSignal](https://documentation.onesignal.com/docs/en/example-full-integration-inbox) ก็เก็บในฐานข้อมูลของแอปเอง | [มีในตัว มีคู่มือ iPhone](https://documentation.onesignal.com/docs/en/web-push-for-ios) | [สูงสุด 30 วัน](https://documentation.onesignal.com/reference/create-message) และ[ยกเลิกได้](https://documentation.onesignal.com/reference/cancel-message) แต่ไม่ชัดว่าแพ็กเกจฟรีใช้ได้ | ต้องสร้างเอง | [มี](https://www.npmjs.com/package/@onesignal/node-onesignal) |
| **Courier** | [มี เก็บ 1 ปี](https://www.courier.com/docs/in-app/how-the-inbox-behaves) | [ผ่าน Firebase](https://www.courier.com/docs/integrations/push/firebase-fcm) เราต่อฝั่งเว็บเอง แทบไม่มีคู่มือสำหรับเว็บ | [ตั้งเวลา](https://www.courier.com/docs/journeys/nodes/delay)และ[ยกเลิก](https://www.courier.com/docs/journeys/invoke)ได้ ไม่พบเพดานของวิธีนี้ | [ได้](https://www.courier.com/docs/in-app/how-the-inbox-behaves) | [มี](https://www.npmjs.com/package/@trycourier/courier) |
| **Novu** | [มี](https://docs.novu.co/platform/inbox) แพ็กเกจฟรี[เก็บ 30 วัน](https://docs.novu.co/platform/developer/limits) | [ผ่าน Firebase หรือ OneSignal](https://docs.novu.co/platform/integrations/push) | [ยกเลิกได้](https://docs.novu.co/api-reference/events/cancel-triggered-event) แต่แพ็กเกจฟรี[ตั้งได้ไม่เกิน 24 ชั่วโมง](https://docs.novu.co/platform/developer/limits) แพ็กเกจ Pro ได้ 7 วันพอดี | [ได้](https://docs.novu.co/platform/inbox) | [มี](https://www.npmjs.com/package/@novu/api) |
| **Knock** | [มี](https://docs.knock.app/in-app-ui/react/feed) [เก็บไม่จำกัด](https://knock.app/pricing) | [ผ่าน Firebase](https://docs.knock.app/integrations/push/firebase) เราต่อฝั่งเว็บเอง | [สูงสุด 365 วัน](https://docs.knock.app/designing-workflows/delay-function) และ[ยกเลิกได้](https://docs.knock.app/send-notifications/canceling-workflows) | [ได้](https://docs.knock.app/in-app-ui/feeds/overview) | [มี](https://www.npmjs.com/package/@knocklabs/node) |
| **MagicBell** | [มี](https://www.magicbell.com/docs/libraries/magicbell-react) | [มีในตัว ระบุว่ารองรับ iPhone](https://www.magicbell.com/web-push) | [ตั้งเวลาได้](https://www.magicbell.com/workflows) ไม่ได้ยืนยันการยกเลิก | ไม่ได้ยืนยัน | [มี](https://www.magicbell.com/docs/libraries/magicbell-js) |
| **Firebase (FCM) + รายการของ Cadence** | ต้องสร้างเอง | ได้ รวมถึง [iPhone](https://firebase.blog/posts/2023/08/fcm-for-safari/) | Cadence ทำเอง | ต้องสร้างเอง | [มี](https://www.npmjs.com/package/firebase-admin) |

เจ้าที่มีชุด React สำเร็จรูปและผมตรวจรุ่นแล้ว (SuprSend, Courier, Novu, Knock) รองรับ React 19 ตามข้อมูลใน npm ([SuprSend](https://www.npmjs.com/package/@suprsend/react), [Courier](https://www.npmjs.com/package/@trycourier/courier-react), [Novu](https://www.npmjs.com/package/@novu/react), [Knock](https://www.npmjs.com/package/@knocklabs/react))

ถ้าใช้ Firebase ควรรู้ว่าวิธีลงทะเบียนเครื่องแบบเดิมกำลังจะถูกถอดออก โดยยังไม่บอกวันที่ ([Firebase](https://firebase.google.com/docs/cloud-messaging/web/get-started)) ขณะที่คู่มือของ Knock, Novu และ Courier ยังใช้แบบเดิม

**เจ้าที่ตัดออก:** NotificationAPI เปลี่ยนชื่อเป็น Pingram และ[เอกสารตอนนี้](https://www.pingram.io/docs)มีแค่อีเมล SMS และเสียง ส่วนเว็บของ [Engagespot](https://engagespot.co) เปิดแล้วขึ้นว่าไม่พบหน้า ผมไม่รู้ว่าปิดบริการหรือเสียชั่วคราว ส่วน Pusher Beams, Pushpad และ Customer.io ไม่ได้ตรวจ

## ราคา

### ตัวอย่างที่ใช้คิด

สมมติว่าในหนึ่งเดือน

- มีบทเรียนใหม่ 4 บท ในคอร์สที่มีนักเรียน 200 คน = แจ้ง 800 ครั้ง
- เรื่องอื่น เช่น คอมเมนต์ คำตอบ Refund Request และเตือนคนที่หายไป = แจ้ง 300 ครั้ง
- รวม 1,100 ครั้ง ทุกครั้งขึ้นทั้งในแอปและเด้งเข้ามือถือ คนละหนึ่งเครื่อง = **2,200 ข้อความ**

โต 10 เท่าคือ 11,000 ครั้ง หรือ 22,000 ข้อความ และมีคนเปิดรับการเด้ง 2,000 คน ตัวเลขนี้เผื่อไว้สูง เพราะจริงๆ บางคนจะไม่เปิดรับการเด้ง

ความต่างสำคัญคือวิธีนับ บางเจ้านับหนึ่งครั้งต่อคน บางเจ้านับแยกในแอปกับมือถือเป็นสองครั้ง

| บริการ | วิธีนับ | ฟรีต่อเดือน | ตอนเริ่มต้น | โต 10 เท่า |
| --- | --- | --- | --- | --- |
| **SuprSend** | [แยกในแอปกับมือถือ](https://www.suprsend.com/pricing) | 10,000 | ฟรี (ใช้ 2,200) | **$100** |
| **OneSignal + รายการของ Cadence** | [จำนวนเครื่องที่เปิดรับ ส่งกี่ครั้งก็ได้](https://onesignal.com/pricing) | ส่งได้ครั้งละไม่เกิน 10,000 เครื่อง | ฟรี | **ฟรี** |
| **Courier** | [หนึ่งครั้งต่อคน](https://www.courier.com/docs/workspaces/billing) | 10,000 | ฟรี (ใช้ 1,100) | $55 |
| **Novu** | [หนึ่งครั้งต่อคน](https://docs.novu.co/platform/account/billing) | 10,000 เกินแล้วหยุดส่ง | ฟรี (ใช้ 1,100) | $30 |
| **Knock** | [แยกในแอปกับมือถือ](https://knock.app/pricing) | 10,000 | ฟรี (ใช้ 2,200) | $250 |
| **MagicBell** | [แยกในแอปกับมือถือ](https://www.magicbell.com/pricing) | 1,000 | เกินโควตาฟรี แพ็กเกจถัดไป $249 | $249 |
| **Firebase (FCM) + รายการของ Cadence** | [ไม่คิดเงิน](https://firebase.google.com/pricing) | ไม่คิดเงิน | ฟรี | ฟรี |

บทเรียนใหม่หนึ่งบทใช้โควตา SuprSend 400 จาก 10,000 ถ้าใช้ตามตัวอย่าง โควตาฟรีจะเต็มเมื่อโตราว 4.5 เท่า ช่วงแรกที่เกิน SuprSend บอกว่า[ยังส่งต่อและจะติดต่อมา](https://www.suprsend.com/pricing) ราคาไม่รวมค่าโฮสต์และเวลาพัฒนา

## เตือนนักเรียนที่หายไป 7 วัน

ทำได้สองแบบ

- **ให้บริการตั้งเวลา:** ทุกครั้งที่นักเรียนเรียน เรายกเลิกการเตือนเดิมแล้วตั้งใหม่อีก 7 วัน
- **ให้ Cadence เช็กวันละครั้ง:** หาคนที่ไม่ได้เรียนมา 7 วันแล้วค่อยสั่งส่ง แบบนี้ไม่ต้องตั้งเวลาหรือยกเลิกที่บริการเลย แต่ Cadence ต้องมีงานที่ทำทุกวัน ซึ่งตอนนี้ยังไม่มี

ถ้าเลือกแบบที่สอง เพดานจำนวนวันของแต่ละเจ้าจะไม่มีผลต่อการเลือก และ Novu ฟรีก็ใช้ได้

สำหรับ SuprSend ผมไม่พบคำสั่งยกเลิกใน SDK ของ Node รุ่น 1.15.1 จึงน่าจะต้องเรียก [API ยกเลิก](https://docs.suprsend.com/reference/cancel-workflow)โดยตรง

## อะไรจะทำให้คำแนะนำเปลี่ยน

- **SuprSend ไม่เด้งบน iPhone จริง** → OneSignal + รายการของ Cadence
- **ยอมสร้างรายการในแอปเอง** → OneSignal น่าใช้กว่า เพราะฟรีนานกว่าและคู่มือ iPhone ชัดกว่า
- **คาดว่าจะโตเร็วและอยากให้ค่าใช้จ่ายต่ำ โดยยังได้รายการในแอปสำเร็จรูป** → Novu ($30) หรือ Courier ($55) แต่ต้องตั้ง Firebase เพิ่ม
- **ไม่อยากมีโลโก้ SuprSend ในรายการแจ้งเตือน** → ต้องจ่าย $100 ต่อเดือนตั้งแต่แรก หรือใช้เจ้าอื่น

## สิ่งที่ยืนยันไม่ได้

- SuprSend ใช้กับ iPhone ได้จริงไหม ตั้งเวลาได้นานสุดกี่วัน แพ็กเกจฟรีใช้การตั้งเวลาได้ไหม และเก็บรายการในแอปย้อนหลังนานแค่ไหน หน้าราคาและเอกสารที่อ่านไม่ได้บอก
- OneSignal แพ็กเกจฟรีตั้งเวลาส่งผ่าน API ได้ไหม [หน้าราคา](https://onesignal.com/pricing)บอกว่าไม่มี "Time Delayed Sends" แต่เปิดให้ส่งผ่าน API ได้ทุกแพ็กเกจ ถ้า Cadence เช็กวันละครั้งเองก็ไม่ติดเรื่องนี้
- คนที่มีหลายเครื่อง SuprSend นับเป็นหนึ่งหรือหลายข้อความ ส่วน Knock [ส่งแยกทุกเครื่อง](https://docs.knock.app/integrations/push/firebase) แต่ไม่ได้บอกชัดว่าคิดเงินแยกไหม
- ราคาเป็นดอลลาร์สหรัฐ และไม่ได้ตรวจภาษี
