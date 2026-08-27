declare module "react-csv" {
  import type { AnchorHTMLAttributes, ReactNode } from "react";
  export function CSVLink(props: AnchorHTMLAttributes<HTMLAnchorElement> & {
    data: unknown[];
    filename?: string;
    children?: ReactNode;
  }): ReactNode;
}