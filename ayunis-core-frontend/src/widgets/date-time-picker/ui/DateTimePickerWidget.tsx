import { useState } from 'react';
import { Button } from '@ayunis/ui/components/button';
import { Input } from '@ayunis/ui/components/input';
import { Label } from '@ayunis/ui/components/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@ayunis/ui/components/popover';
import { Calendar } from '@ayunis/ui/components/calendar';
import { ChevronDownIcon } from 'lucide-react';

interface DateTimePickerWidgetProps {
  label: string;
  date?: Date;
  time: string;
  onDateChange: (date?: Date) => void;
  onTimeChange: (time: string) => void;
  selectDatePlaceholder: string;
}

export function DateTimePickerWidget({
  label,
  date,
  time,
  onDateChange,
  onTimeChange,
  selectDatePlaceholder,
}: Readonly<DateTimePickerWidgetProps>) {
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  return (
    <div className="space-y-2">
      <Label className="px-1">{label}</Label>

      <div className="flex gap-4">
        <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="w-40 justify-between font-normal"
            >
              {date ? date.toLocaleDateString() : selectDatePlaceholder}
              <ChevronDownIcon />
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-auto overflow-hidden p-0" align="start">
            <Calendar
              mode="single"
              selected={date}
              captionLayout="dropdown"
              onSelect={(d) => {
                onDateChange(d ?? undefined);
                setIsDatePickerOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>

        <Input
          type="time"
          step="1"
          value={time}
          onChange={(e) => onTimeChange(e.target.value)}
          className="bg-background appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
        />
      </div>
    </div>
  );
}
