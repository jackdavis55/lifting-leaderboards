import type { Database } from "./database.types";

type Public = Database["public"];
type Functions = Public["Functions"];
type Update = Functions["update_profile"];

// PostgreSQL function parameters can accept null. The type generator infers
// integer from the signature and cannot infer the nullable optional age.
export type AppDatabase = Omit<Database, "public"> & {
  public: Omit<Public, "Functions"> & {
    Functions: Omit<Functions, "update_profile"> & {
      update_profile: Omit<Update, "Args"> & {
        Args: Omit<Update["Args"], "p_age"> & { p_age: number | null };
      };
    };
  };
};
