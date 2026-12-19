import { useEffect, useState } from 'react';
import {
  createUser,
  deleteFoodItem,
  fetchFoodItems,
  fetchUsers,
  updateUserStatus,
} from '../services/api';

function AddPartnerForm({ role, label, onClearMessages, onCreated, onError }) {
  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('test123456');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    onClearMessages();

    try {
      const res = await createUser({
        name,
        organizationName,
        email,
        password,
        role,
        phone,
        address,
      });

      onCreated(res.data, `Added new ${label}: ${res.data.email}`);
      setName('');
      setOrganizationName('');
      setEmail('');
      setPhone('');
      setAddress('');
    } catch (err) {
      onError(err.response?.data?.message || `Failed to add ${label}.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-xs">
      <h2 className="text-base font-semibold text-slate-900">
        Add Another {label}
      </h2>
      <form
        onSubmit={handleSubmit}
        className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contact Name"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <input
          type="text"
          required
          value={organizationName}
          onChange={(e) => setOrganizationName(e.target.value)}
          placeholder={`${label} Organization Name`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={`${label} Email`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (min 6 chars)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Address"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <div className="sm:col-span-2 lg:col-span-3">
          <button
            type="submit"
            disabled={submitting}
            className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? `Adding ${label}...` : `Add ${label}`}
          </button>
        </div>
      </form>
    </section>
  );
}

function PartnerUsersTable({ users, emptyMessage, onToggleStatus }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {users.length === 0 ? (
        <p className="p-6 text-sm text-slate-500">{emptyMessage}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((partner) => (
                <tr key={partner._id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {partner.organizationName || partner.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {partner.name} ({partner.phone || 'N/A'})
                  </td>
                  <td className="px-4 py-3 text-slate-600">{partner.email}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {partner.address || 'N/A'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        partner.accountStatus === 'active'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {partner.accountStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(partner)}
                      className="cursor-pointer rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {partner.accountStatus === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AdminPage() {
  const [users, setUsers] = useState([]);
  const [foodItems, setFoodItems] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState('food');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [usersRes, foodRes] = await Promise.all([
        fetchUsers(),
        fetchFoodItems(),
      ]);
      setUsers(usersRes.data || []);
      setFoodItems(foodRes.data || []);
      setNow(Date.now());
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const [usersRes, foodRes] = await Promise.all([
          fetchUsers(),
          fetchFoodItems(),
        ]);
        if (active) {
          setUsers(usersRes.data || []);
          setFoodItems(foodRes.data || []);
          setNow(Date.now());
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load admin data.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const restaurants = users.filter((u) => u.role === 'restaurant');
  const ngos = users.filter((u) => u.role === 'NGO');
  const availableFoodItems = foodItems.filter(
    (item) =>
      item.status === 'available' &&
      item.availableQuantity > 0 &&
      (!item.expiresAt || new Date(item.expiresAt).getTime() > now)
  );
  const totalPendingRequests = foodItems.reduce(
    (sum, item) =>
      sum + (item.requests || []).filter((r) => r.status === 'pending').length,
    0
  );

  const handleToggleUserStatus = async (targetUser) => {
    const nextStatus =
      targetUser.accountStatus === 'active' ? 'suspended' : 'active';
    const actionWord = nextStatus === 'suspended' ? 'Suspend' : 'Activate';
    const label = targetUser.organizationName || targetUser.name;

    if (!window.confirm(`${actionWord} account "${label}" (${targetUser.email})?`)) {
      return;
    }

    setError('');
    setSuccessMsg('');

    try {
      const res = await updateUserStatus(targetUser._id, nextStatus);
      setUsers((prev) =>
        prev.map((u) => (u._id === targetUser._id ? res.data : u))
      );
      setSuccessMsg(`${label} is now ${nextStatus}.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user status.');
    }
  };

  const clearMessages = () => {
    setError('');
    setSuccessMsg('');
  };

  const handlePartnerCreated = (createdUser, message) => {
    setUsers((prev) => [createdUser, ...prev]);
    setSuccessMsg(message);
  };

  const handleDeleteFood = async (item) => {
    if (
      !window.confirm(
        `Remove food listing "${item.title}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setError('');
    setSuccessMsg('');

    try {
      await deleteFoodItem(item._id);
      setFoodItems((prev) => prev.filter((entry) => entry._id !== item._id));
      setSuccessMsg(`Removed food listing "${item.title}".`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete food listing.');
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Admin Dashboard</h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Monitor restaurants, NGOs, available food items, and incoming requests.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          Refresh All
        </button>
      </div>

      {/* Summary Cards */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
          <p className="text-xs font-medium text-slate-500">Restaurants</p>
          <p className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
            {restaurants.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
          <p className="text-xs font-medium text-slate-500">NGOs</p>
          <p className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">{ngos.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
          <p className="text-xs font-medium text-slate-500">Available Food Items</p>
          <p className="mt-1 text-xl font-bold text-emerald-700 sm:text-2xl">
            {availableFoodItems.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
          <p className="text-xs font-medium text-slate-500">Pending Requests</p>
          <p className="mt-1 text-xl font-bold text-amber-600 sm:text-2xl">
            {totalPendingRequests}
          </p>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {successMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'food', label: `Available Food Items (${availableFoodItems.length})` },
          { id: 'restaurants', label: `Restaurants (${restaurants.length})` },
          { id: 'ngos', label: `NGOs (${ngos.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading admin data...</p>
      ) : (
        <>
          {/* Available Food Items Tab */}
          {activeTab === 'food' && (
            <section className="space-y-4">
              {foodItems.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                  No food items posted by restaurants yet.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {foodItems.map((item) => (
                    <article
                      key={item._id}
                      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                            {item.title}
                          </h3>
                          <p className="text-xs text-slate-500">
                            By{' '}
                            {item.restaurant?.organizationName ||
                              item.restaurant?.name ||
                              'Restaurant'}{' '}
                            • {item.pickupAddress}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            item.availableQuantity > 0
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.availableQuantity} {item.unit} left
                        </span>
                      </div>

                      {/* Requests summary for this item */}
                      <div className="mt-3 border-t border-slate-100 pt-3">
                        <p className="text-xs font-semibold text-slate-600">
                          NGO Requests ({(item.requests || []).length})
                        </p>
                        {(item.requests || []).length === 0 ? (
                          <p className="mt-1 text-xs text-slate-400">No requests yet.</p>
                        ) : (
                          <ul className="mt-1.5 space-y-1 text-xs">
                            {item.requests.map((req) => (
                              <li
                                key={req._id}
                                className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5"
                              >
                                <span className="text-slate-700">
                                  {req.ngo?.organizationName || req.ngo?.name || 'NGO'} —{' '}
                                  <strong>
                                    {req.requestedQuantity} {item.unit}
                                  </strong>
                                </span>
                                <span className="font-semibold capitalize text-slate-600">
                                  {req.status}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleDeleteFood(item)}
                          className="cursor-pointer rounded-md border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                        >
                          Remove Listing
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Restaurants Tab + Add Restaurant Form */}
          {activeTab === 'restaurants' && (
            <div className="space-y-6">
              <AddPartnerForm
                key="restaurant"
                role="restaurant"
                label="Restaurant"
                onClearMessages={clearMessages}
                onCreated={handlePartnerCreated}
                onError={setError}
              />
              <PartnerUsersTable
                users={restaurants}
                emptyMessage="No restaurants registered."
                onToggleStatus={handleToggleUserStatus}
              />
            </div>
          )}

          {/* NGOs Tab + Add NGO Form */}
          {activeTab === 'ngos' && (
            <div className="space-y-6">
              <AddPartnerForm
                key="NGO"
                role="NGO"
                label="NGO"
                onClearMessages={clearMessages}
                onCreated={handlePartnerCreated}
                onError={setError}
              />
              <PartnerUsersTable
                users={ngos}
                emptyMessage="No NGOs registered."
                onToggleStatus={handleToggleUserStatus}
              />
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default AdminPage;
