import React from "react";
import { MessageCircle } from "lucide-react";
import {orderLink} from "./order-link.js";

export function Whatsapp({p,qty,region,listing=false,small=false}) {
  const href=orderLink(p,{qty,region,listing});
  if(!href) return null;
  return <a className={"waOrder"+(small?" waCompact":"")} href={href} target="_blank"
    rel="noopener noreferrer nofollow" aria-label={"Order on WhatsApp · "+(p.pn||p.title)}>
    <MessageCircle size={small?17:20} aria-hidden="true"/>Order on WhatsApp
  </a>;
}
