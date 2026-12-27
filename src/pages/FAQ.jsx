
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Minus } from 'lucide-react';

const FAQS = [
  {
    question: "Is there a discount on my first order?",
    answer: "Yes. Create an account and 15% comes off your first order by itself at checkout. It counts once per customer, and there is no code to enter. An order counts as your first once you create its Order ID."
  },
  {
    question: "How does the 50% puzzle work?",
    answer: "The story on each piece ends with a coded message hiding three words. Sign in and submit your answer. The first correct answer from any piece wins 50% off one order, taken off at checkout by itself in place of the first-order discount. There is one winner each round. When the prize is taken, the page says so."
  },
  {
    question: "What do I get on a large order?",
    answer: "When the clothes in one order come to more than ₦500,000, we make you a free unreleased piece customised in your own style. After you pay, tell us your style on WhatsApp (08107869063) and we take it from there."
  },
  {
    question: "What is your return policy?",
    answer: "You can return a piece within 7 days of delivery if it is unworn, in its original condition and still has its tags. Exchanges depend on available stock. Personalised pieces are final sale."
  },
  {
    question: "Where do you deliver?",
    answer: "For now we deliver within Nigeria, usually in 1-3 business days. Outside Nigeria? Message us on WhatsApp (08107869063) before you order. Delivery in Nigeria is free on orders of ₦50,000 and above. For orders below ₦50,000, the delivery fee is not included in the price: we confirm it once we have your address, before delivery."
  },
  {
    question: "How do I care for my garments?",
    answer: "Each piece comes with specific care instructions. Generally, we recommend cold wash and air dry also don't iron the prints."
  },
  {
    question: "Where are your products made?",
    answer: "Our collections are designed in Lagos , ensuring the highest quality standards and fair labor practices."
  },
  {
    question: "Can I track my order?",
    answer: "Yes. Once your payment is confirmed, your order follows a five-day countdown from confirmed to delivery day. You get one email a day, and you can see where it is any time under Orders in your account."
  }
];

export default function FAQ() {
  const [activeIndex, setActiveIndex] = useState(null);

  return (
    <div className="pt-32 pb-20 min-h-screen">
      <div className="container mx-auto px-6 max-w-3xl">
        <p className="eyebrow mb-5">Here to help</p>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tighter uppercase mb-12 text-center">
          Frequently Asked Questions
        </h1>

        <div className="space-y-4">
          {FAQS.map((faq, index) => (
            <div key={index} className="border-b border-gray-200">
              <button
                onClick={() => setActiveIndex(activeIndex === index ? null : index)}
                className="w-full py-6 flex justify-between items-center text-left hover:text-gray-600 transition-colors"
              >
                <span className="text-lg font-medium pr-8">{faq.question}</span>
                {activeIndex === index ? <Minus size={20} /> : <Plus size={20} />}
              </button>
              <AnimatePresence>
                {activeIndex === index && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <p className="pb-6 text-gray-500 leading-relaxed">
                      {faq.answer}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
      
    </div>
  );
}
