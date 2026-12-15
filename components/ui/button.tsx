import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        // Yellow fill so the ink shadow reads against it; pressing sinks it into the shadow.
        // relative: the ButtonDots inside it place themselves at its right edge.
        default:
          "relative border-2 border-ink bg-highlight text-highlight-foreground shadow-hard hover:bg-highlight/90 key-press",
        destructive:
          "transition-colors bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "transition-colors border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary:
          "transition-colors bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "transition-colors hover:bg-accent hover:text-accent-foreground",
        link: "transition-colors text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

/** The three dots that leave a primary button on release; put one in a link drawn with buttonVariants(). */
function ButtonDots() {
  return (
    <span aria-hidden="true" data-button-dots="" className="button-dots">
      <i />
      <i />
      <i />
    </span>
  )
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, children, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      >
        {children}
        {(variant ?? "default") === "default" ? <ButtonDots /> : null}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button, ButtonDots, buttonVariants }