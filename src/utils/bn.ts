const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnNumber(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

export function formatTaka(amount: number): string {
  const rounded = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  const parts = rounded.split('.');
  const formattedInt = Number(parts[0]).toLocaleString('en-US');
  const combined = parts.length > 1 ? `${formattedInt}.${parts[1]}` : formattedInt;
  return `৳${toBnNumber(combined)}`;
}

export function formatBnDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return toBnNumber(date.toLocaleString());
  }
}

export function getOrderStatusLabel(status: string): string {
  switch (status) {
    case 'pending':
      return 'অপেক্ষমাণ';
    case 'ready':
      return 'প্রস্তুত';
    case 'completed':
      return 'সম্পন্ন';
    case 'cancelled':
      return 'বাতিল';
    default:
      return status;
  }
}

export function getPaymentMethodLabel(method: string): string {
  switch (method) {
    case 'cash':
      return 'নগদ';
    case 'bkash':
      return 'বিকাশ';
    case 'nagad':
      return 'নগদ অ্যাপ';
    case 'card':
      return 'কার্ড';
    default:
      return method;
  }
}

export function getRoleLabel(role: string): string {
  switch (role) {
    case 'super_admin':
      return 'সুপার অ্যাডমিন';
    case 'cashier':
      return 'ক্যাশিয়ার';
    case 'customer':
      return 'কাস্টমার';
    default:
      return role;
  }
}

export function compressImageFile(file: File, maxDim = 600, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Image load error'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}
