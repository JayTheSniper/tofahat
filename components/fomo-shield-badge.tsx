import { ShieldCheck } from 'lucide-react';

type Props = { state?: string; ar: boolean };

export function FomoShieldBadge({ state, ar }: Props) {
  const labels: Record<string, [string, string]> = {
    not_started: ['درع الضمان الذكي · تفويض عند إتمام الطلب', 'FomoDeal Shield · authorization at checkout'],
    pending: ['بانتظار تفويض مزوّد الدفع', 'Waiting for payment-provider authorization'],
    authorized_hold: ['مبلغ مفوّض لدى مزوّد الدفع', 'Payment authorized and held by provider'],
    shipment_verified: ['تم فحص فيديو التجهيز · بانتظار مسح شركة الشحن', 'Video checked · awaiting carrier scan'],
    in_transit: ['تم تأكيد الشحن · رمز التسليم متاح', 'Shipment confirmed · delivery code available'],
    captured: ['تم التأكيد والتحصيل بعد رمز التسليم', 'Captured after delivery-code confirmation'],
    voided: ['انتهت المهلة وأُلغي التفويض', 'Authorization expired and was released'],
    failed: ['تعذّر إكمال التفويض', 'Authorization could not be completed'],
  };
  const [arabic, english] = labels[state || 'not_started'] || labels.not_started;
  return <span className="fomo-shield-badge"><ShieldCheck size={16} aria-hidden="true"/>{ar ? arabic : english}</span>;
}
