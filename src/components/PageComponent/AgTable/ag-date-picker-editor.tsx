import type { ICellEditorParams } from 'ag-grid-community';
import type { DatePickerProps } from 'antd';
import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import { isNaN } from 'lodash-es';
import { forwardRef, useImperativeHandle, useRef } from 'react';

// 判断是不是日期字符串
export const isDateString = (value: string) => {
  try {
    if (!isNaN(Date.parse(value))) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
};

type DatePickerEditorRef = Record<string, any>;
type DatePickerEditorProps = ICellEditorParams & {
  controlProps: DatePickerProps;
};

const AgDatePickerEditor = forwardRef<
  DatePickerEditorRef,
  DatePickerEditorProps
>((props, ref) => {
  const value = useRef(isDateString(props.value) ? dayjs(props.value) : null);

  useImperativeHandle(ref, () => ({
    getValue() {
      return dayjs.isDayjs(value.current)
        ? value.current.format('YYYY-MM-DD')
        : value.current;
    },
  }));

  const handleChange = (val: dayjs.Dayjs, dateString: string) => {
    value.current = val;
    if (typeof props.controlProps?.onChange === 'function') {
      props.controlProps.onChange(val, dateString);
    }
    props.stopEditing();
  };

  return (
    <DatePicker
      style={{ width: '100%' }}
      inputReadOnly
      variant="outlined"
      size="small"
      defaultOpen
      {...props.controlProps}
      value={value.current}
      onChange={handleChange}
    />
  );
});

export default AgDatePickerEditor;
