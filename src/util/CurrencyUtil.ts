class CurrencyUtil {
  static formatCurrency = (
    value: number | string,
    currency = 'IDR',
  ): string => {
    const formatter = Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      trailingZeroDisplay: 'stripIfInteger',
    });

    return formatter.format(Number(value));
  };
}

export default CurrencyUtil;
