"use client";
import { useRepository } from "@/lib/use-repository";
import { subscribeVisits, visitRepository } from "./repository";

export const useVisits = () =>
  useRepository(visitRepository.list, subscribeVisits);
