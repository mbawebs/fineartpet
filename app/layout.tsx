import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata={title:'Fine Art Pet Portraits',description:'Turn your favorite pet photo into a beautiful fine-art digital portrait.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
