use std::io::{self, Write};

fn recibo(salida: &mut impl Write, cliente: &str, total: i32) -> io::Result<()> {
    writeln!(salida, "Cliente: {cliente}")?;
    writeln!(salida, "Total: ${total}")?;
    Ok(())
}