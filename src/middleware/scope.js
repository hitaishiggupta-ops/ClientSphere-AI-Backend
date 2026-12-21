/**
 * Data scoping middleware & helpers:
 * - admin: all clients
 * - manager / account_manager: only clients where owner_id (manager_id) === user.id
 * - client: only their own client_id
 */
function getClientScopeWhere(user, clientKey = 'id') {
  if (!user) return { [clientKey]: -1 };
  if (user.role === 'admin') return {};
  if (user.role === 'client') {
    return { [clientKey]: user.clientId || -1 };
  }
  // manager / account_manager
  return clientKey === 'id' ? { ownerId: user.id } : {};
}

function canAccessClient(user, client) {
  if (!user || !client) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'client') {
    return Number(user.clientId) === Number(client.id ?? client);
  }
  // manager / account_manager
  const ownerId = client.ownerId ?? client.managerId ?? client.owner_id ?? client.manager_id;
  return Number(ownerId) === Number(user.id);
}

function attachScope(req, _res, next) {
  if (req.user) {
    req.scope = {
      role: req.user.role,
      userId: req.user.id,
      clientId: req.user.clientId || null,
      clientWhere: getClientScopeWhere(req.user, 'id'),
      relatedWhere: req.user.role === 'client' ? { clientId: req.user.clientId || -1 } : {},
      isAdmin: req.user.role === 'admin',
    };
  }
  return next();
}

module.exports = {
  getClientScopeWhere,
  canAccessClient,
  attachScope,
};
