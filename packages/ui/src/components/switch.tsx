import * as React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';

import { cn } from '@ayunis/ui/lib/cn';

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>): React.ReactElement {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer data-[state=checked]:bg-primary data-[state=unchecked]:bg-fill-stronger focus-visible:ring-ring/50 inline-flex h-[1.375rem] w-[2.375rem] shrink-0 items-center rounded-full p-[2px] shadow-xs transition-[background-color,box-shadow] duration-200 ease-soft outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          'pointer-events-none block size-[1.125rem] rounded-full bg-white data-[state=checked]:bg-primary-foreground shadow-knob ring-0 transition-[translate] duration-[220ms] ease-[cubic-bezier(0.3,1.3,0.5,1)] data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0',
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
