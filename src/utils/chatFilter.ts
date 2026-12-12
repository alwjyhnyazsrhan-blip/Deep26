/**
 * Utility to identify automated attack, raid, bomb, and steal messages
 * so they are never sent or displayed in player chat.
 */
export const isAttackChatMessage = (
  senderOrMsg?: string | { sender?: string; userName?: string; text?: string; message?: string },
  textInput?: string
): boolean => {
  let sender = '';
  let text = '';

  if (typeof senderOrMsg === 'object' && senderOrMsg !== null) {
    sender = String(senderOrMsg.sender || senderOrMsg.userName || '');
    text = String(senderOrMsg.text || senderOrMsg.message || '');
  } else {
    sender = String(senderOrMsg || '');
    text = String(textInput || '');
  }

  const s = sender.toLowerCase().trim();
  const t = text.toLowerCase().trim();

  // Attack senders
  const attackSenders = [
    'القوات الصاروخية',
    'رسالة التفجير',
    'قنبلة الموت الأسود',
    'السارق',
    'وحش القبيلة',
    'هجوم',
    'غارة',
    'قصف',
  ];

  if (attackSenders.some((as) => s.includes(as.toLowerCase()))) {
    return true;
  }

  // Attack content keywords
  const attackKeywords = [
    'صاروخ صغير',
    'صاروخ متوسط',
    'صاروخ كبير',
    'قصف القبطان',
    'أطلق القبطان',
    'رسالة التفجير',
    'رسالة تفجير موجهة',
    'قنبلة الموت الأسود',
    'عملية التسلل وسرقة السمك',
    'استولى القبطان',
    'من أسطول القبطان',
    'هاجم وحش القبيلة',
    'غارة بحرية',
    'هجوم بحري',
    'ودمر خلفية الميناء',
    'لتدمير الميناء',
    'طاقة جميع سفنه',
    'طاقة كل سفينة',
  ];

  return attackKeywords.some((kw) => t.includes(kw.toLowerCase()));
};
