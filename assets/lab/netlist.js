// One possible standard-cell mapping. Values are settled binary states, without delays.
export const verilog = `module half_adder(
  input  wire A, B,
  output wire SUM, CARRY
);
  assign SUM   = A ^ B;
  assign CARRY = A & B;
endmodule`

export const pins = ['A', 'B', 'GND', 'CARRY', 'SUM', 'VDD']
export const cells = [
  ['A', 'B', 'N'],
  ['A', 'N', 'X'],
  ['B', 'N', 'Y'],
  ['X', 'Y', 'SUM'],
  ['N', null, 'CARRY'],
].map(([a, b, out], i) => {
  const name = 'U' + (i + 1),
    mid = name + '.mid'
  // Source/drain treated as two terminals of a bidirectional switch.
  const mos = (type, gate, from, to) => ({ type, gate, from, to })
  const devices = [mos('p', a, 'VDD', out), mos('n', a, out, b ? mid : 'GND')]
  if (b) devices.push(mos('p', b, 'VDD', out), mos('n', b, mid, 'GND'))
  return { name, a, b, out, devices }
})
