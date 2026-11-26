'use client';

import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export default function GsapScrollEffects() {
  useEffect(() => {
    // Wrap all GSAP animations in a context for automatic garbage collection & cleanup
    const ctx = gsap.context(() => {
      // 1. Cinematic Hero Singularity Parallax Scrub
      const heroBg = document.querySelector('.hero-singularity-img');
      const heroSection = document.querySelector('#hero-section');

      if (heroBg && heroSection) {
        gsap.to(heroBg, {
          yPercent: 20,
          scale: 1.08,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSection,
            start: 'top top',
            end: 'bottom top',
            scrub: 1.2,
          },
        });
      }

      // 2. Section Headings Smooth Entrance
      const sectionHeadings = document.querySelectorAll('.gsap-section-header');
      sectionHeadings.forEach((heading) => {
        gsap.fromTo(
          heading,
          { opacity: 0, y: 35 },
          {
            opacity: 1,
            y: 0,
            duration: 0.9,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: heading,
              start: 'top 88%',
              toggleActions: 'play none none none',
            },
          }
        );
      });

      // 3. Why-Us Benefits Cards Staggered Cascade
      const whyUsSection = document.querySelector('#why-us');
      const whyUsCards = document.querySelectorAll('#why-us .metallic-card');
      if (whyUsSection && whyUsCards.length > 0) {
        gsap.fromTo(
          whyUsCards,
          { opacity: 0, y: 40, scale: 0.96 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.8,
            stagger: 0.1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: whyUsSection,
              start: 'top 78%',
              toggleActions: 'play none none none',
            },
          }
        );
      }

      // 4. Testimonial / Transaction Proofs Grid Entrance
      const proofSection = document.querySelector('#bukti-transaksi');
      const proofCards = document.querySelectorAll('#bukti-transaksi .metallic-card');
      if (proofSection && proofCards.length > 0) {
        gsap.fromTo(
          proofCards,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            stagger: 0.08,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: proofSection,
              start: 'top 80%',
              toggleActions: 'play none none none',
            },
          }
        );
      }

      // 5. How To Order (Cara Order) Steps Stagger
      const howToOrderSection = document.querySelector('#cara-order');
      const stepCards = document.querySelectorAll('#cara-order .step-card');
      if (howToOrderSection && stepCards.length > 0) {
        gsap.fromTo(
          stepCards,
          { opacity: 0, x: -25 },
          {
            opacity: 1,
            x: 0,
            duration: 0.8,
            stagger: 0.12,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: howToOrderSection,
              start: 'top 82%',
              toggleActions: 'play none none none',
            },
          }
        );
      }

      // 6. WhatsApp Official Hub Box Reveal
      const waHub = document.querySelector('#whatsapp-hub');
      if (waHub) {
        gsap.fromTo(
          waHub,
          { opacity: 0, y: 30, scale: 0.98 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.85,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: waHub,
              start: 'top 85%',
              toggleActions: 'play none none none',
            },
          }
        );
      }

      // Refresh ScrollTrigger calculations after initial layout settles
      ScrollTrigger.refresh();
    });

    return () => {
      ctx.revert(); // Cleans up all GSAP animations and ScrollTrigger instances
    };
  }, []);

  return null;
}
