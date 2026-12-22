import {
  ArrowRight,
  Gift,
  Heart,
  MailCheck,
  PlusCircle,
  ShieldCheck,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const steps = [
  {
    icon: PlusCircle,
    title: '1. Створи кімнату',
    description:
      'Додай назву, бюджет, завантаж фото кімнати та запроси друзів чи колег із фото й іменами.',
  },
  {
    icon: MailCheck,
    title: '2. Опублікуй та збери згоди',
    description:
      'Учасники отримають листи-запрошення, підтвердять участь і заповнять свої приватні побажання.',
  },
  {
    icon: Shuffle,
    title: '3. Запусти розподіл',
    description:
      'Коли всі підтвердять участь, алгоритм чесно зʼєднає пари без спойлерів для жодного гравця.',
  },
  {
    icon: Heart,
    title: '4. Готуй подарунок',
    description:
      'Кожен побачить лише свого підопічного та його побажання на персональній сторінці.',
  },
] as const;

export function HomePage() {
  return (
    <div className="space-y-12">
      {/* Hero-секція з описом та святковим стилістичним елементом */}
      <section className="grid items-center gap-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3.5 py-1 text-xs font-semibold text-red-700">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Обмін подарунками без спойлерів</span>
          </span>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Організуй «Таємного Санту» для друзів, сімʼї чи команди
          </h1>

          <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
            Забудь про папірці в капелюсі та незручні таблиці. Створюй кімнати, запрошуй учасників
            на пошту, дозволь кожному таємно вказати власні побажання — а система чесно розподілить
            пари, зберігши повну інтригу навіть для організатора.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/rooms/new"
              className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-800"
            >
              <span>Створити кімнату</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/rooms"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <span>Мої кімнати</span>
            </Link>
          </div>
        </div>

        {/* Декоративний стилістичний елемент */}
        <div className="lg:col-span-5">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-700 via-red-800 to-rose-950 p-6 text-white shadow-lg">
            <div
              className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-white/10 blur-xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-amber-300/15 blur-xl"
              aria-hidden="true"
            />

            <div className="relative space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
                  <Gift className="h-6 w-6 text-amber-200" aria-hidden="true" />
                </div>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-rose-100">
                  Приватність 100%
                </span>
              </div>

              <div>
                <p className="text-xs font-semibold tracking-wider text-rose-200 uppercase">
                  Як зберігається таємниця
                </p>
                <p className="mt-1 text-lg font-bold">Твій підопічний відкривається лише тобі</p>
              </div>

              <div className="space-y-2.5 rounded-xl border border-white/15 bg-black/20 p-4 text-sm text-rose-50">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  <span>Побажання бачить лише учасник і його Санта</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MailCheck className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>Листи після розподілу без спойлерів</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Як це працює */}
      <section className="space-y-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-900">Як усе працює</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Чотири прості кроки від створення кімнати до вручення подарунків
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-700">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Плашка із закликом створити кімнату */}
      <section className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-red-200 bg-gradient-to-r from-red-50 via-rose-50 to-amber-50 p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-slate-900">Готові розпочати гру?</h2>
          <p className="text-sm text-slate-700">
            Створіть нову кімнату прямо зараз і запросіть перших учасників.
          </p>
        </div>

        <Link
          to="/rooms/new"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-800"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>Створити кімнату</span>
        </Link>
      </section>
    </div>
  );
}
