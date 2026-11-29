import React from 'react'
import { createRoot } from 'react-dom/client'
import Island from './Island.jsx'
import Overlay from './Overlay.jsx'
import './island.css'
import './overlay.css'

const overlay = window.location.hash === '#overlay'
if (overlay) document.documentElement.classList.add('overlay-document')
createRoot(document.getElementById('root')).render(<React.StrictMode>{overlay ? <Overlay /> : <Island />}</React.StrictMode>)
