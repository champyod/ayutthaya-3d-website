// Ported verbatim from the reference build (LANDMARKS, BEATS, UI strings). Thai text unchanged.
import type { Landmark, Vec3 } from '../lib/types'

const vec3 = (x: number, y: number, z: number): Vec3 => [x, y, z]

export const LANDMARKS: Landmark[] = [
  {
    id: 'japanese-village',
    name: 'หมู่บ้านญี่ปุ่น',
    englishName: 'Ban Yipun (Shuinsen Quarter)',
    pos: vec3(148, 2.3, 152),
    titlePos: vec3(166, 15.5, 150),
    titleRotY: -Math.PI * 0.44,
    sideFlip: false,
    photos: [
      {
        src: "/photos/japanese-village-1.jpg",
        title: 'พื้นที่อนุสรณ์หมู่บ้านญี่ปุ่น ริมฝั่งเจ้าพระยา ตำบลเกาะเรียน',
        credit: 'ภาพถ่าย: © Mr.Peerapong Prasutr, CC BY-SA 4.0, Wikimedia Commons',
        accent: '#6b3529'
      },
      {
        src: "/photos/japanese-village-2.jpg",
        title: 'อาคารจัดแสดงประวัติชุมชนญี่ปุ่นและการค้าสำเภาตราชาด',
        credit: 'ภาพถ่าย: © Mr.Peerapong Prasutr, CC BY-SA 4.0, Wikimedia Commons',
        accent: '#593d2b'
      },
      {
        src: "/photos/japanese-village-3.jpg",
        title: 'หลักศิลาจารึกและสวนรำลึกชุมชนญี่ปุ่นสมัยกรุงศรีอยุธยา',
        credit: 'ภาพถ่าย: © TYORON2, CC BY-SA 3.0, Wikimedia Commons',
        accent: '#4a3b31'
      }
    ]
  },
  {
    id: 'baan-hollanda',
    name: 'บ้านฮอลันดา',
    englishName: 'Baan Hollanda (VOC 1634)',
    pos: vec3(132, 2.35, 86),
    titlePos: vec3(151, 15.5, 84),
    titleRotY: -Math.PI * 0.45,
    sideFlip: true,
    photos: [
      {
        src: "/photos/baan-hollanda-1.jpg",
        title: 'อาคารบ้านฮอลันดาสีส้มอิฐสองชั้น บนที่ตั้งสถานีการค้า VOC',
        credit: 'ภาพถ่าย: © Paakpoomnoywat, CC BY-SA 4.0, Wikimedia Commons',
        accent: '#9c4a2d'
      },
      {
        src: "/photos/baan-hollanda-2.jpg",
        title: 'แผนที่กรุงศรีอยุธยา ค.ศ. 1691 แสดงแนวคุ้งน้ำและสถานีการค้าต่างชาติ',
        credit: 'เอกสารประวัติศาสตร์: Simon de La Loubère (1691), Public Domain, Wikimedia Commons',
        accent: '#6e5338'
      },
      {
        src: "/photos/baan-hollanda-3.png",
        title: 'ผังเกาะเมืองและย่านการค้านอกกำแพงพระนครต้นคริสต์ศตวรรษที่ 17',
        credit: 'แผนที่ประวัติศาสตร์: Wikimedia Commons, CC BY-SA',
        accent: '#574433'
      }
    ]
  },
  {
    id: 'wat-phanan-choeng',
    name: 'วัดพนัญเชิงวรวิหาร',
    englishName: 'Wat Phanan Choeng (1324 CE)',
    pos: vec3(106, 2.5, 24),
    titlePos: vec3(126, 20.0, 22),
    titleRotY: -Math.PI * 0.62,
    sideFlip: false,
    photos: [
      {
        src: "/photos/wat-phanan-choeng-1.jpg",
        title: 'พระพุทธไตรรัตนนายก (หลวงพ่อโต / ซำปอกง) สูง 19 เมตร',
        credit: 'ภาพถ่าย: Wikimedia Commons, CC BY-SA 4.0 (File:Ayutthaya Thailand Wat Phanan Choeng Golden Big Buddha.JPG)',
        accent: '#8c6422'
      },
      {
        src: "/photos/wat-phanan-choeng-2.jpg",
        title: 'พระพุทธรูปปูนปั้นลงรักปิดทองภายในพระวิหารหลวงวัดพนัญเชิง',
        credit: 'ภาพถ่าย: Wikimedia Commons, CC BY-SA 4.0 (File:Ayutthaya Thailand Wat Phanan Choeng Golden Buddhas Statues.JPG)',
        accent: '#78531e'
      },
      {
        src: "/photos/wat-phanan-choeng-3.jpg",
        title: 'ตำแหน่งวัดพนัญเชิงฝั่งตะวันออกเฉียงใต้ตรงข้ามหัวแหลมบางกะจะ',
        credit: 'เอกสารประวัติศาสตร์: Simon de La Loubère (1691), Public Domain, Wikimedia Commons',
        accent: '#694a29'
      }
    ]
  },
  {
    id: 'pom-phet',
    name: 'ป้อมเพชร',
    englishName: 'Pom Phet (Bang Kaja Bastion)',
    pos: vec3(46, 2.4, -12),
    titlePos: vec3(35, 15.0, -26),
    titleRotY: Math.PI * 0.22,
    sideFlip: true,
    photos: [
      {
        src: "/photos/pom-phet-1.jpg",
        title: 'กำแพงอิฐสลับศิลาแลงหนา 14 เมตร และช่องเชิงเทินปืนใหญ่ป้อมเพชร',
        credit: 'ภาพถ่าย: © Daniel R. Witte, CC BY-SA 4.0, Wikimedia Commons',
        accent: '#8a4229'
      },
      {
        src: "/photos/pom-phet-2.png",
        title: 'ยุทธศาสตร์ป้อมปราการรอบเกาะเมืองหลังสงครามคราวเสียพระสุริโยทัย',
        credit: 'แผนภาพประวัติศาสตร์: Wikimedia Commons, CC BY-SA',
        accent: '#6b3a2a'
      },
      {
        src: "/photos/pom-phet-3.jpg",
        title: 'หัวแหลมป้อมเพชร จุดบรรจบแม่น้ำป่าสักและแม่น้ำเจ้าพระยา (บางกะจะ)',
        credit: 'เอกสารประวัติศาสตร์: Simon de La Loubère (1691), Public Domain, Wikimedia Commons',
        accent: '#593e2e'
      }
    ]
  },
  {
    id: 'portuguese-st-joseph',
    name: 'วัดนักบุญยอแซฟ (โปรตุเกส)',
    englishName: 'Portuguese Quarter & St. Joseph Church',
    pos: vec3(-78, 2.35, 44),
    titlePos: vec3(-82, 16.5, 62),
    titleRotY: Math.PI,
    sideFlip: false,
    photos: [
      {
        src: "/photos/portuguese-st-joseph-1.jpg",
        title: 'อาคารวัดนักบุญยอแซฟ (วัดเซนต์โยเซฟ) ริมแม่น้ำเจ้าพระยาฝั่งใต้',
        credit: 'ภาพถ่าย: © Uhooep, CC BY-SA 4.0, Wikimedia Commons',
        accent: '#997730'
      },
      {
        src: "/photos/portuguese-st-joseph-2.jpg",
        title: 'แนวฐานรากอิฐโบราณสถานซานเปโดร ในเขตหมู่บ้านโปรตุเกส ตำบลสำเภาล่ม',
        credit: 'ภาพถ่าย: © แอนเดอร์สัน, CC BY-SA 4.0, Wikimedia Commons',
        accent: '#7c432d'
      },
      {
        src: "/photos/portuguese-st-joseph-3.jpg",
        title: 'หลุมขุดค้นทางโบราณคดีและโครงสร้างอิฐชุมชนโปรตุเกสสมัยอยุธยา',
        credit: 'ภาพถ่าย: © แอนเดอร์สัน, CC BY-SA 4.0, Wikimedia Commons',
        accent: '#633928'
      }
    ]
  },
  {
    id: 'wat-chaiwatthanaram',
    name: 'วัดไชยวัฒนาราม',
    englishName: 'Wat Chaiwatthanaram (1630 CE)',
    pos: vec3(-192, 2.6, -74),
    titlePos: vec3(-218, 23.0, -74),
    titleRotY: Math.PI * 0.5,
    sideFlip: true,
    photos: [
      {
        src: "/photos/wat-chaiwatthanaram-1.jpg",
        title: 'พระปรางค์ศรีรัตนมหาธาตุและเมรุทิศเมรุรายริมฝั่งตะวันตกของแม่น้ำเจ้าพระยา',
        credit: 'ภาพถ่าย: © Mr.Peerapong Prasutr, CC BY-SA 4.0, Wikimedia Commons',
        accent: '#8b4128'
      },
      {
        src: "/photos/wat-chaiwatthanaram-2.jpg",
        title: 'ผังจักรวาลทัศน์เขาพระสุเมรุและระเบียงคดวัดไชยวัฒนาราม',
        credit: 'ภาพถ่าย: © เกริกชัย อินทร์ปอ, CC BY-SA 3.0 (WLM), Wikimedia Commons',
        accent: '#743924'
      },
      {
        src: "/photos/wat-chaiwatthanaram-3.jpg",
        title: 'เงาพระปรางค์ประธานสูง 35 เมตร ยามอาทิตย์อัสดงเหนือคุ้งน้ำบ้านป้อม',
        credit: 'ภาพถ่าย: Wikimedia Commons, CC BY-SA 2.0 (File:Wat Chaiwatthanaram, Ayutthaya, Thailand.jpg)',
        accent: '#5e2c22'
      }
    ]
  }
];
