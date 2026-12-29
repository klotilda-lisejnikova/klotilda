/**
 * The bcrypt cost of admin passwords. `seed:admin` hashes with it and the login compares an unknown
 * e-mail against a hash of the same cost, so both refusals take as long.
 */
export const PASSWORD_HASH_ROUNDS = 10;
