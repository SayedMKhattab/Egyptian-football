using UnityEngine;

namespace WorldFootball3D.Customization
{
    public class KitMaterialCustomizer : MonoBehaviour
    {
        [SerializeField] private Renderer jerseyRenderer;
        [SerializeField] private Renderer shortsRenderer;
        [SerializeField] private Renderer socksRenderer;
        [SerializeField] private Renderer bootsRenderer;

        private MaterialPropertyBlock _mpb;

        private void Awake()
        {
            _mpb = new MaterialPropertyBlock();
        }

        public void ApplyKitColors(Color primary, Color secondary, Color shorts, Color socks, Color boots)
        {
            if (_mpb == null) _mpb = new MaterialPropertyBlock();

            ApplyColor(jerseyRenderer, "_BaseColor", primary);
            ApplyColor(jerseyRenderer, "_SecondaryColor", secondary);
            ApplyColor(shortsRenderer, "_BaseColor", shorts);
            ApplyColor(socksRenderer, "_BaseColor", socks);
            ApplyColor(bootsRenderer, "_BaseColor", boots);
        }

        private void ApplyColor(Renderer r, string prop, Color c)
        {
            if (r == null) return;
            r.GetPropertyBlock(_mpb);
            _mpb.SetColor(prop, c);
            r.SetPropertyBlock(_mpb);
        }
    }
}
