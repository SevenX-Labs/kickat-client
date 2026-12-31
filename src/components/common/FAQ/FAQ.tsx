"use client";

import { useState } from 'react';
import { Plus } from 'lucide-react';
import styles from './FAQ.module.css';
import { usePublicSettings } from '@/hooks/usePublicSettings';

export function FAQ() {
  const [activeIndex, setActiveIndex] = useState<number | null>(0);
  const { delivery } = usePublicSettings();

  const isFreeDeliveryAll = delivery ? (!delivery.deliveryFeeEnabled || delivery.freeDeliveryThreshold === 0) : false;
  const daysText = delivery?.estimatedDays ? `${delivery.estimatedDays} business days` : '2-4 business days';

  let shippingAnswer = `We offer fast standard shipping across India (${daysText}).`;
  if (delivery) {
    if (isFreeDeliveryAll) {
      shippingAnswer = `We offer free standard shipping on all orders within India. Standard delivery typically takes ${daysText}.`;
    } else {
      shippingAnswer = `We offer free standard shipping on all orders over ₹${delivery.freeDeliveryThreshold} within India. For orders under ₹${delivery.freeDeliveryThreshold}, a standard delivery rate of ₹${delivery.deliveryFee} applies. Standard shipping typically takes ${daysText}.`;
    }
  }

  const returnWindowDays =
    typeof delivery?.returnWindowDays === 'number' && delivery.returnWindowDays > 0
      ? delivery.returnWindowDays
      : null;

  const faqs = [
    {
      question: "What is your shipping policy?",
      answer: shippingAnswer,
    },
    {
      question: "When can I cancel my order?",
      answer: "You can cancel your order until it is out for delivery, with no cancellation fee. Before pickup (Placed, Processing, or Packed), your order is cancelled once the courier confirms and online payments are refunded to your original payment method. If the courier has already picked up your parcel (Shipped), cancelling starts a return request with the courier — your refund begins once the parcel returns to us, and if the courier still comes, please refuse it. Once an order is Out for Delivery, it cannot be cancelled online, but you can refuse it at the door (online payments are refunded after the parcel returns). For Cash on Delivery (COD) orders, no online refund is needed."
    },
    {
      question: "What is your return policy?",
      answer: returnWindowDays
        ? `Eligible items (such as leashes, collars, harnesses, toys, grooming tools, and feeders) can be returned within ${returnWindowDays} day${returnWindowDays === 1 ? '' : 's'} of delivery. For hygiene and safety, pet food, treats, chews, shampoos, dry baths, and aquarium liquid medicines are non-returnable. After a delivered order passes warehouse quality check (QC), online payment refunds go to your original payment method and COD refunds are transferred via bank/UPI.`
        : "Eligible items (such as leashes, collars, harnesses, toys, grooming tools, and feeders) can be returned within the active return window after delivery. For hygiene and safety, pet food, treats, chews, shampoos, dry baths, and aquarium liquid medicines are non-returnable. After a delivered order passes warehouse quality check (QC), online payment refunds go to your original payment method and COD refunds are transferred via bank/UPI."
    },
    {
      question: "How do I track my order?",
      answer: "Once your order ships, you will receive an email with a tracking number. You can also view real-time tracking information by logging into your Account and visiting the Orders page."
    },
    {
      question: "Are your grooming products safe for sensitive skin?",
      answer: "Absolutely. All KickAt grooming products are formulated with natural, hypoallergenic ingredients specifically designed to be gentle on sensitive pet skin. We never use harsh chemicals or artificial parabens."
    },
  ];

  const toggleAccordion = (index: number) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <section id="faq" className={styles.section}>
      <div className={styles.container}>
        <div className={styles.header}>
          <span className={styles.eyebrow}>Got Questions?</span>
          <h2 className={styles.title}>
            Frequently Asked <em className={styles.titleAccent}>Questions</em>
          </h2>
        </div>

        <div className={styles.accordion}>
          {faqs.map((faq, index) => {
            const isActive = activeIndex === index;
            return (
              <div 
                key={index} 
                className={`${styles.faqItem} ${isActive ? styles.active : ''}`}
              >
                <button 
                  className={styles.questionBtn} 
                  onClick={() => toggleAccordion(index)}
                  aria-expanded={isActive}
                >
                  {faq.question}
                  <div className={styles.iconWrapper}>
                    <Plus size={18} strokeWidth={2.5} />
                  </div>
                </button>
                <div className={styles.answerWrapper}>
                  <div className={styles.answerInner}>
                    <div className={styles.answer}>
                      <p>{faq.answer}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
