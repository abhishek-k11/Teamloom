'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';
import { IconPlus, IconFolder, IconUsers, IconGlobe } from '@/components/icons';
import { CreateOrgModal } from '@/features/organizations/components/create-org-modal';

const steps = [
  {
    step: '01',
    title: 'Create workspace',
    description: 'Spin up a dedicated space for your team’s projects and permissions.',
    icon: IconGlobe,
  },
  {
    step: '02',
    title: 'Add your first project',
    description: 'Organize work streams so tasks and ownership stay crystal clear.',
    icon: IconFolder,
  },
  {
    step: '03',
    title: 'Invite teammates',
    description: 'Bring collaborators in with roles — everyone stays aligned.',
    icon: IconUsers,
  },
] as const;

export function NoOrganizationState() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <CreateOrgModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />

      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        <div className="relative px-6 py-10 sm:px-10 sm:py-12">
          <div className="relative mx-auto max-w-3xl text-center">
            <BrandMark className="mx-auto mb-5 h-12 w-12" />
            <h2 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
              Welcome to Teamloom
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-neutral-600">
              Create your first workspace to start organizing projects, tasks, and your team — everything stays in
              one place.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
              <Button size="lg" leftIcon={<IconPlus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
                Create workspace
              </Button>
              <Link href="/organizations">
                <Button variant="secondary" size="lg">
                  Learn more
                </Button>
              </Link>
            </div>
            <p className="mt-4 text-xs text-neutral-500">
              Prefer to explore first?{' '}
              <Link href="/organizations" className="font-medium text-primary-600 hover:text-primary-700">
                View workspace settings
              </Link>
            </p>
          </div>
        </div>

        <div className="grid gap-4 border-t border-neutral-200/80 bg-white/60 px-6 py-8 backdrop-blur-sm sm:grid-cols-3 sm:px-8">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="flex flex-col rounded-2xl border border-neutral-100 bg-white/95 p-5 shadow-xs transition-shadow hover:shadow-medium"
              >
                <div className="mb-4 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">{item.step}</span>
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-base font-semibold text-neutral-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-500">{item.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
