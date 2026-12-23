import React from 'react';
import { useBatchedSlider } from '../hooks/useBatchedSlider';

interface BatchedRangeSliderProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'type' | 'value' | 'onChange'
  > {
  value: number;
  onCommit: (value: number) => void;
}

export const BatchedRangeSlider: React.FC<BatchedRangeSliderProps> = ({
  value,
  onCommit,
  ...rest
}) => {
  const slider = useBatchedSlider(value, onCommit);

  return (
    <input
      {...rest}
      type="range"
      value={slider.value}
      onChange={(e) => slider.onChange(parseFloat(e.target.value) || 0)}
      onPointerDown={(e) => {
        slider.onPointerDown();
        rest.onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        slider.onPointerUp();
        rest.onPointerUp?.(e);
      }}
      onPointerCancel={(e) => {
        slider.onPointerCancel();
        rest.onPointerCancel?.(e);
      }}
      onBlur={(e) => {
        slider.onBlur();
        rest.onBlur?.(e);
      }}
    />
  );
};
