/**
 * Creative A prototype data. Isolated lab, NOT the storefront. Images are the founder's existing campaign
 * photographs used as provisional layers; they are not clean product cut-outs (see docs/PHOTOGRAPHY_BRIEF.md).
 * Names and links come from the real catalogue and ranges; no copy here asserts anything about material or provenance.
 */
const P = "/media/products/";
export const IMG = {
  fabric: `${P}FullSizeRender.jpg`,
  rawdah: `${P}BF349E98-CC08-4CDD-B0E4-F2147D499BFB.jpg`,
  mukallah: `${P}ED32043A-DB99-43DB-8033-77C4935C13B3.jpg`,
  sayyani: `${P}8D403FBE-DD51-4E56-BBEC-3A690D5B439F.jpg`,
  bahiyyah: `${P}25426D2F-17C0-4AE3-9B53-C35F941554C3.jpg`,
  thalib: `${P}1A73C8A1-F560-466D-9959-D13802959821.jpg`,
  qafsah: `${P}B63283A5-B66C-4A73-9000-E90BDB31000C.jpg`,
  thobeWhite: `${P}05DE8008-7D87-4C6E-A0E0-0DE60FCBE6DB.jpg`,
  thobeBlack: `${P}D153C9B5-CD5D-4303-A87F-EDB14FAEFC5E.jpg`,
  kufi: `${P}7B1B21CA-1D9D-4BE4-BB55-13C50941CFD4.jpg`,
};

export const MENU = [
  {
    key: "heritage",
    label: "Heritage",
    href: "/collections/yaqeen-heritage",
    note: "Shemaghs and kufis",
    links: [
      { label: "Ar-Rawdah Edition", href: "/products/shemagh-ar-rawdah-pristine-white-with-red-cream-embroidery", img: IMG.rawdah },
      { label: "Al-Mukallah Edition", href: "/products/al-mukallah-royal-black", img: IMG.mukallah },
      { label: "As-Sayyani Edition", href: "/products/as-sayyani", img: IMG.sayyani },
      { label: "Masri Banded Kufi", href: "/products/masri-banded-kufi", img: IMG.kufi },
    ],
  },
  {
    key: "clothing",
    label: "Clothing",
    href: "/collections/yaqeen-clothing",
    note: "Thobes and djellabas",
    links: [
      { label: "White Saudi Thobe", href: "/products/white-saudi-thobe-ad-daffa", img: IMG.thobeWhite },
      { label: "Black Saudi Thobe", href: "/products/black-saudi-thobe-ad-daffa", img: IMG.thobeBlack },
    ],
  },
  { key: "gifting", label: "Gifting", href: "/gifts", note: "Personalised gift boxes", links: [{ label: "Build a gift", href: "/gifts", img: IMG.qafsah }] },
] as const;

export const ROWS = [
  { title: "Heritage", sub: "Shemaghs and kufis", href: "/collections/yaqeen-heritage", img: IMG.rawdah },
  { title: "Clothing", sub: "Thobes and djellabas", href: "/collections/yaqeen-clothing", img: IMG.thobeWhite },
  { title: "Essentials", sub: "Qurans, prayer mats, accessories", href: "/collections/yaqeen-essentials", img: IMG.bahiyyah },
  { title: "Gifting", sub: "Personalised and curated boxes", href: "/gifts", img: IMG.mukallah },
] as const;
