package main

type Tamano int

func (t Tamano) String() string {
    if t >= 1000000 {
        return fmt.Sprintf("%.1f MB", float64(t)/1000000)
    }
    if t >= 1000 {
        return fmt.Sprintf("%.1f kB", float64(t)/1000)
    }
    return fmt.Sprintf("%d B", int(t))
}