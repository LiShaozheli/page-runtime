import type { ICellEditorParams } from 'ag-grid-community';
import type { InputNumberProps } from 'antd';
import { InputNumber } from 'antd';
import BigNumber from 'bignumber.js';
import { isNil } from 'lodash-es';
import { forwardRef, useImperativeHandle, useState } from 'react';

type NumberEditorRef = Record<string, any>;
type NumberEditorProps = ICellEditorParams & {
  controlProps?: InputNumberProps;
};

const isNumOrStrNum = (value) => new BigNumber(value).isFinite();

const AgNumberEditor = forwardRef<NumberEditorRef, NumberEditorProps>(
  (props, ref) => {
    const [value, setValue] = useState(props.value);

    useImperativeHandle(ref, () => ({
      getValue() {
        return value;
      },
    }));

    const handleChange = (val: number | string | undefined) => {
      if (isNil(val) || isNumOrStrNum(val)) {
        setValue(val);
        if (typeof props.controlProps?.onChange === 'function') {
          props.controlProps.onChange(val);
        }
      }
    };
    return (
      <InputNumber
        autoFocus
        style={{ width: '100%' }}
        variant="outlined"
        size="small"
        {...props.controlProps}
        value={value}
        onChange={handleChange}
      />
    );
  },
);

export default AgNumberEditor;
