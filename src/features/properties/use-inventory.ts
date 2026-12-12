"use client";

import { useRepository, type LoadState } from "@/lib/use-repository";
import { propertyRepository, subscribeInventory } from "./repository";
import type { Property } from "./schema";

export function useInventory(): LoadState<Property[]> {
  return useRepository(list, subscribeInventory);
}

export function useProperty(id: string): LoadState<Property | null> {
  return useRepository(propertyRepository.getById, subscribeInventory, id);
}

async function list() {
  return (await propertyRepository.list({ scope: "all" })).items;
}
