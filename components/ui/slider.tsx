import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"
import { cn } from "@/lib/utils"

export type SliderProps = React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & {
  /** One name per thumb, for a range with two or more; a single thumb takes aria-label. */
  thumbLabels?: readonly string[]
}

const Slider = React.forwardRef<React.ElementRef<typeof SliderPrimitive.Root>, SliderProps>(
  ({ className, thumbLabels, "aria-label": ariaLabel, "aria-describedby": describedBy, "aria-invalid": invalid, ...props }, ref) => {
    const thumbs = Math.max(1, (props.value ?? props.defaultValue ?? [0]).length)
    return (
      <SliderPrimitive.Root
        ref={ref}
        data-slider=""
        className={cn("group/slider relative flex w-full touch-none select-none items-center", className)}
        {...props}
      >
        <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-secondary">
          <SliderPrimitive.Range className="absolute h-full bg-primary" />
        </SliderPrimitive.Track>
        {/* The thumb, not the root, has role="slider", so its name, description and invalid state go here. */}
        {Array.from({ length: thumbs }, (_, index) => (
          <SliderPrimitive.Thumb
            key={index}
            aria-label={thumbLabels?.[index] ?? ariaLabel}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            className="block h-5 w-5 rounded-full border-2 border-primary bg-background ring-offset-background transition-colors motion-safe:transition-[color,background-color,border-color,scale] motion-safe:duration-(--motion-press) motion-safe:group-active/slider:scale-115 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
          />
        ))}
      </SliderPrimitive.Root>
    )
  }
)
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }
