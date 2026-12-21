import { useEffect } from "react";
import { BRAND } from "./brand";

export function useTitle(title?: string) {
  useEffect(() => {
    document.title = `${title ? `${title} | ` : ""}${BRAND.name} ${BRAND.product}`;
  }, [title]);
}
