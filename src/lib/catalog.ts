export type CatalogProduct = {
  slug:string;name:string;category:string;description:string;price:number;image:string;
  sku:string;barcode:string;sizes:string[];stock:number;
  variants?:{size:string;stock:number}[];
};

export const products:CatalogProduct[]=[
{slug:"studio-overshirt",name:"Studio Cotton Overshirt",category:"Men",description:"A relaxed layer cut from substantial brushed cotton, finished with a clean collar and considered utility pockets.",price:3490,image:"https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85",sku:"GR-M-001",barcode:"890100000001",sizes:["S","M","L","XL"],stock:18},
{slug:"everyday-knit",name:"Everyday Rib Knit",category:"Women",description:"A softly structured rib-knit essential with a flattering straight silhouette.",price:2290,image:"https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=85",sku:"GR-W-002",barcode:"890100000002",sizes:["XS","S","M","L"],stock:0},
{slug:"wide-leg-trouser",name:"Tailored Wide-Leg Trouser",category:"Women",description:"Fluid tailoring with a high-rise waist and an easy full-length drape.",price:3890,image:"https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=85",sku:"GR-W-003",barcode:"890100000003",sizes:["XS","S","M","L"],stock:9},
{slug:"club-hoodie",name:"Club Fleece Hoodie",category:"Teens",description:"An everyday heavyweight fleece hoodie with a relaxed fit.",price:2690,image:"https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85",sku:"GR-T-004",barcode:"890100000004",sizes:["S","M","L"],stock:12},
{slug:"mini-weekender",name:"Mini Weekender Set",category:"Kids",description:"A soft two-piece set designed for all-day comfort and easy layering.",price:1990,image:"https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=85",sku:"GR-K-005",barcode:"890100000005",sizes:["2Y","4Y","6Y","8Y"],stock:6},
{slug:"court-low",name:"Court Low Sneaker",category:"Shoes",description:"A pared-back court silhouette with a cushioned footbed and tonal detailing.",price:4990,image:"https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85",sku:"GR-S-006",barcode:"890100000006",sizes:["UK 6","UK 7","UK 8","UK 9"],stock:4},
{slug:"linen-shirt",name:"Relaxed Linen Shirt",category:"Men",description:"Breathable linen-blend fabric, an easy shape and subtle texture.",price:3190,image:"https://images.unsplash.com/photo-1603252110481-7ba873bf42ab?auto=format&fit=crop&w=900&q=85",sku:"GR-M-007",barcode:"890100000007",sizes:["S","M","L","XL"],stock:0},
{slug:"canvas-tote",name:"Everyday Canvas Tote",category:"Accessories",description:"A durable everyday carryall with reinforced handles.",price:990,image:"https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=900&q=85",sku:"GR-A-008",barcode:"890100000008",sizes:["One size"],stock:25}
];
export const categories=["Men","Women","Teens","Kids","Shoes"];