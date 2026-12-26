import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,color,border-color,transform,box-shadow] duration-200 ease-out disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45 [&_svg]:size-[1.1em] [&_svg]:shrink-0 active:scale-[0.97]",
  {
    variants: {
      variant: {
        // Solid titanium-white: the primary action.
        primary: "btn-sheen [--sheen:rgb(47_125_255/0.28)] bg-white text-black shadow-[0_0_0_0_rgba(47,125,255,0)] hover:bg-titanium-100 hover:shadow-[0_8px_30px_-8px_rgba(184,188,195,0.45)]",
        // Electric: used sparingly for the single most important action in a flow.
        accent: "btn-sheen bg-electric-500 text-white hover:bg-electric-600 hover:shadow-[0_8px_30px_-6px_rgba(47,125,255,0.6)]",
        outline: "border border-graphite-600 text-white hover:border-titanium-400 hover:bg-graphite-850",
        ghost: "text-titanium-300 hover:bg-graphite-850 hover:text-white",
        link: "text-electric-400 underline-offset-4 hover:underline px-0! h-auto!",
        danger: "bg-danger/15 text-danger border border-danger/40 hover:bg-danger/25",
      },
      size: {
        sm: "h-9 rounded-md px-3.5 text-sm",
        md: "h-11 rounded-md px-5 text-[0.9375rem]",
        lg: "h-13 rounded-lg px-7 text-base",
        icon: "size-10 rounded-md",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
