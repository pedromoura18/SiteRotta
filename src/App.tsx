import { useState, useEffect, lazy, Suspense } from 'react'
import { Header } from './components/Header'
import { HomePage } from './components/HomePage'
import { Footer } from './components/Footer'
import { SiteProvider } from './context/SiteContext'
import type { NavPage } from './components/Header'

// Code Splitting (Opção A): páginas secundárias e todo o Portal do Cliente / Master
// só são baixados pelo navegador quando realmente acessados.
const AboutPage = lazy(() =>
  import('./components/AboutPage').then((m) => ({ default: m.AboutPage }))
)
const ServicesPage = lazy(() =>
  import('./components/ServicesPage').then((m) => ({ default: m.ServicesPage }))
)
const ProductCatalog = lazy(() =>
  import('./components/ProductCatalog').then((m) => ({ default: m.ProductCatalog }))
)
const ProductDetailPage = lazy(() =>
  import('./components/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
)
const ContactPage = lazy(() =>
  import('./components/ContactPage').then((m) => ({ default: m.ContactPage }))
)
const ClientPortalPage = lazy(() =>
  import('./components/client-portal/ClientPortalPage').then((m) => ({
    default: m.ClientPortalPage,
  }))
)

function PageFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[#F8FAFE]">
      <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-white px-5 py-2.5 shadow-sm">
        <span className="h-2.5 w-2.5 rounded-full bg-[#3568FD] animate-pulse" />
        <span className="text-xs font-bold text-[#25174E]">Carregando...</span>
      </div>
    </div>
  )
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<NavPage>('home')
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)

  // Sincronização com o Hash da URL
  useEffect(() => {
    const parseHash = () => {
      const hash = window.location.hash

      if (hash.startsWith('#/produto/')) {
        const prodId = hash.replace('#/produto/', '').trim()
        if (prodId) {
          setSelectedProductId(prodId)
          setCurrentPage('produtos')
          window.scrollTo({ top: 0, behavior: 'smooth' })
          return
        }
      }

      setSelectedProductId(null)

      if (hash === '#/sobre') {
        setCurrentPage('sobre')
      } else if (hash === '#/servicos') {
        setCurrentPage('servicos')
      } else if (hash === '#/catalogo' || hash === '#/produtos') {
        setCurrentPage('produtos')
      } else if (hash === '#/contato') {
        setCurrentPage('contato')
      } else if (
        hash === '#/area-cliente' ||
        hash === '#/portal' ||
        hash === '#/cliente' ||
        hash === '#/login'
      ) {
        setCurrentPage('area-cliente')
      } else if (hash === '#/diretoria' || hash === '#/admin' || hash === '#/gestao') {
        setCurrentPage('diretoria')
      } else {
        setCurrentPage('home')
      }

      window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    parseHash()
    window.addEventListener('hashchange', parseHash)
    return () => window.removeEventListener('hashchange', parseHash)
  }, [])

  const handleNavigate = (page: NavPage) => {
    setSelectedProductId(null)
    setCurrentPage(page)
    const newHash =
      page === 'home' ? '#/' : page === 'produtos' ? '#/catalogo' : `#/${page}`
    if (window.location.hash !== newHash) {
      window.location.hash = newHash
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSelectProduct = (productId: string) => {
    setSelectedProductId(productId)
    window.location.hash = `#/produto/${productId}`
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBackToCatalog = () => {
    ;(window as unknown as Record<string, unknown>).__rottaCatalogIntent = {
      type: 'restore-or-listing',
    }
    setSelectedProductId(null)
    window.location.hash = '#/catalogo'
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (currentPage === 'area-cliente' || currentPage === 'diretoria') {
    return (
      <SiteProvider>
        <Suspense fallback={<PageFallback />}>
          <ClientPortalPage
            onNavigateHome={() => handleNavigate('home')}
            initialRole={currentPage === 'diretoria' ? 'director' : 'client'}
          />
        </Suspense>
      </SiteProvider>
    )
  }

  return (
    <SiteProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col selection:bg-blue-100 selection:text-rotta-navy">
        {/* Header Fixo */}
        <Header currentPage={currentPage} onNavigate={handleNavigate} />

        {/* Conteúdo Dinâmico por Página (carregamento sob demanda via Suspense) */}
        <main className="flex-1">
          <Suspense fallback={<PageFallback />}>
            {selectedProductId ? (
              <ProductDetailPage
                productId={selectedProductId}
                onBack={handleBackToCatalog}
                onSelectProduct={handleSelectProduct}
              />
            ) : currentPage === 'home' ? (
              <HomePage
                onNavigate={handleNavigate}
                onSelectProduct={handleSelectProduct}
              />
            ) : currentPage === 'sobre' ? (
              <AboutPage />
            ) : currentPage === 'servicos' ? (
              <ServicesPage
                onNavigateToProducts={() => handleNavigate('produtos')}
              />
            ) : currentPage === 'produtos' ? (
              <ProductCatalog onSelectProduct={handleSelectProduct} />
            ) : currentPage === 'contato' ? (
              <ContactPage onNavigate={handleNavigate} />
            ) : null}
          </Suspense>
        </main>

        {/* Rodapé */}
        <Footer onNavigate={handleNavigate} />
      </div>
    </SiteProvider>
  )
}
