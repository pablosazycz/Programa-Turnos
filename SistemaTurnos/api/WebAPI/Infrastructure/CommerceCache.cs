using System.Collections.Frozen;
using System.Data;
using Dapper;

namespace WebAPI.Infrastructure;

public class CommerceCache
{
    private FrozenSet<int> _activeCommerces = FrozenSet<int>.Empty;
    
    public void Refresh(IDbConnection db)
    {
        var ids = db.Query<int>("SELECT id FROM comercios WHERE activo = TRUE");
        _activeCommerces = ids.ToFrozenSet();
    }

    public bool IsActive(int id) => _activeCommerces.Contains(id);
}
