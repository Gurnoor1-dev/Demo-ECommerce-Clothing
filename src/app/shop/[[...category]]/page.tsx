import {Header,Footer,Catalog} from "@/components/store";
import {categories} from "@/lib/catalog";
import {getStoreProducts} from "@/lib/store-data";

export const dynamic="force-dynamic";

export default async function Shop({params}:{params:Promise<{category?:string[]}>}){
  const c=(await params).category?.[0];
  const title=categories.find(x=>x.toLowerCase()===c?.toLowerCase())||"All pieces";
  const all=await getStoreProducts();
  const items=c?all.filter(x=>x.category.toLowerCase()===c.toLowerCase()):all;
  return <><Header/><main className="container" style={{paddingTop:65}}><p className="eyebrow muted">GURNOOR / Shop</p><h1 className="serif" style={{fontSize:65}}>{title}</h1><p className="muted">{items.length} considered pieces</p><Catalog items={items}/></main><Footer/></>;
}
