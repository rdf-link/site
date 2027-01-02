/** A class that another can be made from: see `datable`. */
export type Constructor<Kind> = new (...values: any[]) => Kind
