'use strict';
const TS_RATES={
  "version": 1,
  "currency": "TRY",
  "grams": 1000,
  "offers": [
    {
      "id": "microzey-pla-pro-basic",
      "kind": "PLA",
      "label": "microZEY PLA Pro Basic",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/microzey-pla-pro-basic",
      "cents": 45900,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "esun-pla-basic",
      "kind": "PLA",
      "label": "eSUN PLA Basic",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/esun-pla-basic",
      "cents": 64690,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "sunlu-pla",
      "kind": "PLA",
      "label": "Sunlu PLA",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/sunlu-pla",
      "cents": 66690,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "iplus",
      "kind": "PLA+",
      "label": "PLA+ 500 Siyah",
      "store": "İstanbul Filament",
      "url": "https://www.istanbulfilament.com/pla-500mms-ten-rengi1kg-1885",
      "cents": 45900,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "filamix-pla-plus",
      "kind": "PLA+",
      "label": "Filamix PLA+",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/filamix-pla-plus",
      "cents": 64690,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "microzey-hs-petg",
      "kind": "PETG",
      "label": "microZEY HS PETG",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/microzey-hs-petg",
      "cents": 41900,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "sunlu-petg",
      "kind": "PETG",
      "label": "Sunlu PETG",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/sunlu-petg",
      "cents": 55890,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "filamix-hyper-petg",
      "kind": "PETG",
      "label": "Filamix Hyper PETG",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/filamix-hyper-petg",
      "cents": 62090,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "iabs",
      "kind": "ABS",
      "label": "ABS Siyah",
      "store": "İstanbul Filament",
      "url": "https://www.istanbulfilament.com/abs-siyah-1.75-mm-1kg-muhendislik-filament",
      "cents": 57500,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "sunlu-abs",
      "kind": "ABS",
      "label": "Sunlu ABS",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/sunlu-abs",
      "cents": 61090,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "filamix-asa",
      "kind": "ASA",
      "label": "Filamix ASA",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/filamix-asa",
      "cents": 82690,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "sunlu-asa",
      "kind": "ASA",
      "label": "Sunlu ASA",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/sunlu-asa",
      "cents": 102390,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "itpu",
      "kind": "TPU",
      "label": "TPU 95A Naturel",
      "store": "İstanbul Filament",
      "url": "https://www.istanbulfilament.com/tpu-95a-filament-naturel-seffaf-1-kg-175mm-005-mm",
      "cents": null,
      "status": "out",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "filamix-tpu",
      "kind": "TPU",
      "label": "Filamix TPU",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/filamix-tpu",
      "cents": 95690,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "sunlu-tpu-95a",
      "kind": "TPU",
      "label": "Sunlu TPU-95A",
      "store": "3DMANYA",
      "url": "https://3dmanya.com/urun/sunlu-tpu-95a",
      "cents": 134590,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    },
    {
      "id": "nylon",
      "kind": "Naylon",
      "label": "Sunlu Easy PA Siyah",
      "store": "Proff 3D",
      "url": "https://www.proff3d.com/sunlu-easy-pa-nylon-filament-black-siyah-1.75mm-1-kg",
      "cents": 119495,
      "status": "ok",
      "checked": "2026-12-29T17:10:05Z",
      "attempt": "2026-12-29T17:10:05Z"
    }
  ]
};
