import { useState } from 'react';
import biryaniImg from '../assets/hyderabad/biryani.jpg';
import doubleKaMeethaImg from '../assets/hyderabad/double-ka-meetha.jpg';
import vegetableRiceImg from '../assets/hyderabad/vegetable-rice.jpg';
import { loginUser } from '../services/api';

const HYDERABAD_SHOWCASE = [
  {
    title: 'Hyderabadi Dum Biryani',
    subtitle: 'Fragrant saffron basmati & spices',
    tag: 'Signature Main',
    image: biryaniImg,
  },
  {
    title: 'Vegetable Rice',
    subtitle: 'Aromatic spiced rice & garden veggies',
    tag: 'Wholesome Meal',
    image: vegetableRiceImg,
  },
  {
    title: 'Double Ka Meetha',
    subtitle: 'Saffron rabri & toasted dry fruits',
    tag: 'Classic Dessert',
    image: doubleKaMeethaImg,
  },
];

function LoginPage({ onLoginSuccess }) {
  const [role, setRole] = useState('restaurant');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const res = await loginUser({ email, password, role });
      onLoginSuccess(res.data, res.token);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Login failed. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="grid gap-6 sm:gap-8 lg:grid-cols-12 lg:items-center">
        {/* Login Card */}
        <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs sm:p-8 lg:col-span-5">
          <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
            Welcome to FoodShare
          </p>
          <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
            Sign in to continue
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 sm:text-sm">
            Sign in as a Restaurant, NGO, or Admin to manage surplus food sharing.
          </p>

          {/* Role Selector */}
          <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
            {['restaurant', 'NGO', 'admin'].map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  setRole(option);
                  setError('');
                }}
                className={`cursor-pointer rounded-lg py-2 text-xs font-semibold capitalize transition sm:text-sm ${
                  role === option
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : `Login as ${role}`}
            </button>
          </form>
        </section>

        {/* Hyderabad Culinary Showcase */}
        <section className="lg:col-span-7">
          <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
                  Hyderabad Food Rescue Network
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
                  Fresh surplus meals, shared locally
                </h2>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                Zero Waste Initiative
              </span>
            </div>

            <p className="mt-1.5 text-sm text-slate-500">
              Connecting local kitchens across Hyderabad with verified NGOs so freshly
              prepared food reaches communities in time.
            </p>

            {/* Featured Hyderabad Dish Photos */}
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {HYDERABAD_SHOWCASE.map((dish) => (
                <article
                  key={dish.title}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition hover:shadow-sm"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-200">
                    <img
                      src={dish.image}
                      alt={dish.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3">
                    <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      {dish.tag}
                    </span>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                      {dish.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">{dish.subtitle}</p>
                  </div>
                </article>
              ))}
            </div>

            {/* Quick Role Summary */}
            <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="font-semibold text-slate-800">Restaurants</p>
                <p className="mt-0.5 text-slate-500">
                  Post surplus quantities &amp; approve NGO pickup requests.
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="font-semibold text-slate-800">NGOs</p>
                <p className="mt-0.5 text-slate-500">
                  Search available listings &amp; request exact meal counts.
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="font-semibold text-slate-800">Admins</p>
                <p className="mt-0.5 text-slate-500">
                  Onboard partners &amp; monitor active listings safely.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default LoginPage;
