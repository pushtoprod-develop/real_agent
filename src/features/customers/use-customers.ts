"use client";
import { useRepository } from "@/lib/use-repository";
import { customerRepository, subscribeCustomers } from "./repository";
const list = () => customerRepository.list({ scope: "all" });
export const useCustomers = () => useRepository(list, subscribeCustomers);
export const useCustomer = (id: string) =>
  useRepository(customerRepository.getById, subscribeCustomers, id);
