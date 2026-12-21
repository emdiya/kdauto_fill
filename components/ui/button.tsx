import React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 font-semibold transition disabled:opacity-40",
  {
    variants: {
      variant: {
        default: "bg-rose-600 hover:bg-rose-700 text-white",
        outline: "border border-slate-300 hover:bg-slate-500/10",
        ghost: "hover:bg-slate-500/10",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  asChild,
  variant,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "default" | "outline" | "ghost";
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={styles({ variant, className })} {...props} />;
}
