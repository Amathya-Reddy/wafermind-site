import{i as e,n as t,r as n,t as r}from"./build.astro_astro_type_script_index_0_lang.DvFyIvqn.js";var i=[{name:`project.v`,kind:`rtl`,text:`// SPDX-License-Identifier: Apache-2.0
\`default_nettype none

// 10 MHz input clock. Host commands use a toggle handshake on ui_in[7].
module tt_um_amathya_reddy_serial_bridge (
    input  wire [7:0] ui_in,
    output wire [7:0] uo_out,
    input  wire [7:0] uio_in,
    output wire [7:0] uio_out,
    output wire [7:0] uio_oe,
    input  wire       ena,
    input  wire       clk,
    input  wire       rst_n
);
    localparam [1:0] IDLE=2'd0, UART=2'd1, SPI=2'd2, I2C=2'd3;
    reg [1:0] active;
    reg ack, valid, error_flag, response_hi;
    reg [7:0] data_reg, response, uart_buffer;
    reg [6:0] i2c_addr;
    reg uart_pending, uart_bad;
    reg uart_start, spi_start, i2c_start, i2c_read;

    wire uart_tx, uart_tx_done, uart_rx_done, uart_rx_error;
    wire [7:0] uart_rx_data;
    wire spi_cs_n, spi_sclk, spi_mosi, spi_done;
    wire [7:0] spi_result;
    wire scl_low, sda_low, i2c_done, i2c_error;
    wire [7:0] i2c_result;
    wire busy = active != IDLE;
    wire accept_cmd = !busy && (ui_in[7] != ack);
    wire fetch_uart = accept_cmd && ui_in[6:0] == 7'h72;

    uart_core #(.BIT_CLKS(8'd87)) uart_i (
        .clk(clk), .rst_n(rst_n), .tx_start(uart_start), .tx_data(data_reg),
        .tx(uart_tx), .tx_done(uart_tx_done), .rx(uio_in[0]),
        .rx_data(uart_rx_data), .rx_done(uart_rx_done), .rx_error(uart_rx_error)
    );
    spi_master #(.HALF_CLKS(8'd5)) spi_i (
        .clk(clk), .rst_n(rst_n), .start(spi_start), .data_in(data_reg),
        .miso(uio_in[2]), .mosi(spi_mosi), .sclk(spi_sclk), .cs_n(spi_cs_n),
        .data_out(spi_result), .done(spi_done)
    );
    i2c_master #(.HALF_CLKS(8'd50)) i2c_i (
        .clk(clk), .rst_n(rst_n), .start(i2c_start), .read_mode(i2c_read),
        .addr(i2c_addr), .data_in(data_reg), .scl_in(uio_in[6]), .sda_in(uio_in[7]),
        .scl_low(scl_low), .sda_low(sda_low),
        .data_out(i2c_result), .done(i2c_done), .error(i2c_error)
    );

    // I2C: drive 0 or release (never actively drive high).
    assign uio_out = {2'b00, spi_cs_n, spi_sclk, spi_mosi, 1'b0, uart_tx, 1'b0};
    assign uio_oe  = {sda_low, scl_low, 1'b1, 1'b1, 1'b1, 1'b0, 1'b1, 1'b0};
    assign uo_out  = {busy, valid, error_flag, ack,
                      response_hi ? response[7:4] : response[3:0]};
    wire _unused = &{ena, uio_in[5:3], uio_in[1], 1'b0};

    always @(posedge clk) begin
        if (!rst_n) begin
            active <= IDLE;
            ack <= 0; valid <= 0; error_flag <= 0; response_hi <= 0;
            data_reg <= 0; response <= 0; i2c_addr <= 7'h50;
            uart_buffer <= 0; uart_pending <= 0; uart_bad <= 0;
            uart_start <= 0; spi_start <= 0; i2c_start <= 0; i2c_read <= 0;
        end else begin
            uart_start <= 0; spi_start <= 0; i2c_start <= 0;
            // Start only when the previous operation is complete. Acknowledge
            // every accepted command with its toggle bit.
            if (accept_cmd) begin
                ack <= ui_in[7];
                case (ui_in[6:4])
                    3'd0: data_reg[3:0] <= ui_in[3:0];
                    3'd1: data_reg[7:4] <= ui_in[3:0];
                    3'd2: begin
                        active <= UART; uart_start <= 1;
                        valid <= 0; error_flag <= 0;
                    end
                    3'd3: begin
                        active <= SPI; spi_start <= 1;
                        valid <= 0; error_flag <= 0;
                    end
                    3'd4: begin
                        active <= I2C; i2c_start <= 1; i2c_read <= 0;
                        valid <= 0; error_flag <= 0;
                    end
                    3'd5: i2c_addr <= data_reg[6:0];
                    3'd6: begin
                        active <= I2C; i2c_start <= 1; i2c_read <= 1;
                        valid <= 0; error_flag <= 0;
                    end
                    3'd7: begin
                        case (ui_in[3:0])
                            4'd0: response_hi <= 0;
                            4'd1: response_hi <= 1;
                            4'd2: begin
                                response <= uart_buffer;
                                valid <= uart_pending;
                                error_flag <= !uart_pending || uart_bad;
                                uart_pending <= 0;
                                uart_bad <= 0;
                            end
                            4'd3: begin
                                valid <= 0;
                                error_flag <= 0;
                                response <= 0;
                            end
                            default: error_flag <= 1;
                        endcase
                    end
                endcase
            end
            case (active)
                UART: if (uart_tx_done) begin
                    active <= IDLE; response <= data_reg; valid <= 1;
                end
                SPI: if (spi_done) begin
                    active <= IDLE; response <= spi_result; valid <= 1;
                end
                I2C: if (i2c_done) begin
                    active <= IDLE; response <= i2c_read ? i2c_result : data_reg;
                    valid <= !i2c_error; error_flag <= i2c_error;
                end
                default: begin end
            endcase
            // Background UART receiver: a one-byte mailbox. A simultaneous
            // fetch consumes the older byte while retaining the new byte.
            if (uart_rx_done) begin
                uart_buffer <= uart_rx_data;
                uart_pending <= 1;
                uart_bad <= uart_rx_error || (uart_pending && !fetch_uart);
            end
        end
    end
endmodule
`},{name:`uart.v`,kind:`rtl`,text:`// SPDX-License-Identifier: Apache-2.0
\`default_nettype none
// Asynchronous serial UART, 8 data bits, no parity, one stop bit.
// Nominal 115200 baud with BIT_CLKS=87 and a 10 MHz input clock.
module uart_core #(
    parameter [7:0] BIT_CLKS = 8'd87
)(
    input wire clk, rst_n, tx_start,
    input wire [7:0] tx_data,
    output wire tx,
    output reg tx_done,
    input wire rx,
    output reg [7:0] rx_data,
    output reg rx_done, rx_error
);
    reg [9:0] tx_shift;
    reg [7:0] tx_count;
    reg [3:0] tx_index;
    reg tx_busy;
    assign tx = tx_busy ? tx_shift[0] : 1'b1;

    localparam [1:0] RX_IDLE=2'd0, RX_START=2'd1, RX_DATA=2'd2, RX_STOP=2'd3;
    reg rx_meta, rx_sync;
    reg [1:0] rx_state;
    reg [7:0] rx_count, rx_shift;
    reg [2:0] rx_index;

    always @(posedge clk) begin
        if (!rst_n) begin
            tx_shift <= 10'h3ff; tx_count <= 0; tx_index <= 0;
            tx_busy <= 0; tx_done <= 0;
        end else begin
            tx_done <= 0;
            if (!tx_busy) begin
                if (tx_start) begin
                    tx_shift <= {1'b1, tx_data, 1'b0};
                    tx_count <= 0; tx_index <= 0; tx_busy <= 1;
                end
            end else if (tx_count == BIT_CLKS - 8'd1) begin
                tx_count <= 0;
                if (tx_index == 4'd9) begin
                    tx_busy <= 0;
                    tx_done <= 1;
                end else begin
                    tx_shift <= {1'b1, tx_shift[9:1]};
                    tx_index <= tx_index + 4'd1;
                end
            end else tx_count <= tx_count + 8'd1;
        end
    end

    always @(posedge clk) begin
        if (!rst_n) begin
            rx_meta <= 1; rx_sync <= 1; rx_state <= RX_IDLE;
            rx_count <= 0; rx_index <= 0; rx_shift <= 0;
            rx_data <= 0; rx_done <= 0; rx_error <= 0;
        end else begin
            rx_meta <= rx;
            rx_sync <= rx_meta;
            rx_done <= 0;
            case (rx_state)
                RX_IDLE: if (!rx_sync) begin
                    rx_state <= RX_START;
                    rx_count <= 0;
                end
                RX_START: if (rx_count == (BIT_CLKS >> 1) - 8'd1) begin
                    rx_count <= 0;
                    if (!rx_sync) begin
                        rx_state <= RX_DATA;
                        rx_index <= 0;
                    end else rx_state <= RX_IDLE;  // false start
                end else rx_count <= rx_count + 8'd1;
                RX_DATA: if (rx_count == BIT_CLKS - 8'd1) begin
                    rx_count <= 0;
                    rx_shift[rx_index] <= rx_sync;
                    if (rx_index == 3'd7) rx_state <= RX_STOP;
                    else rx_index <= rx_index + 3'd1;
                end else rx_count <= rx_count + 8'd1;
                RX_STOP: if (rx_count == BIT_CLKS - 8'd1) begin
                    rx_data <= rx_shift;
                    rx_error <= !rx_sync;
                    rx_done <= 1;
                    rx_state <= RX_IDLE;
                end else rx_count <= rx_count + 8'd1;
                default: rx_state <= RX_IDLE;
            endcase
        end
    end
endmodule
`},{name:`spi_master.v`,kind:`rtl`,text:`// SPDX-License-Identifier: Apache-2.0
\`default_nettype none
// SPI mode 0 (CPOL=0, CPHA=0), 8-bit words, MSB first.
module spi_master #(
    parameter [7:0] HALF_CLKS = 8'd5
)(
    input wire clk, rst_n, start,
    input wire [7:0] data_in,
    input wire miso,
    output reg mosi, sclk, cs_n,
    output reg [7:0] data_out,
    output reg done
);
    reg [7:0] count, tx_shift, rx_shift;
    reg [2:0] bit_index;

    always @(posedge clk) begin
        if (!rst_n) begin
            mosi <= 0; sclk <= 0; cs_n <= 1; done <= 0;
            count <= 0; bit_index <= 0; tx_shift <= 0; rx_shift <= 0; data_out <= 0;
        end else begin
            done <= 0;
            if (cs_n) begin
                if (start) begin
                    cs_n <= 0;
                    sclk <= 0;
                    mosi <= data_in[7];
                    tx_shift <= data_in;
                    rx_shift <= 0;
                    bit_index <= 3'd7;
                    count <= 0;
                end
            end else if (count == HALF_CLKS - 8'd1) begin
                count <= 0;
                if (!sclk) begin
                    sclk <= 1;
                    rx_shift[bit_index] <= miso;
                end else begin
                    sclk <= 0;
                    if (bit_index == 0) begin
                        cs_n <= 1;
                        done <= 1;
                        data_out <= rx_shift;
                        mosi <= 0;
                    end else begin
                        bit_index <= bit_index - 3'd1;
                        mosi <= tx_shift[bit_index - 3'd1];
                    end
                end
            end else count <= count + 8'd1;
        end
    end
endmodule
`},{name:`i2c_master.v`,kind:`rtl`,text:`// SPDX-License-Identifier: Apache-2.0
\`default_nettype none
// Simple single-master, 7-bit I2C. One byte per transaction.
// Write: START address+W ACK data ACK STOP.
// Read:  START address+R ACK data NACK STOP.
// Open drain. No clock stretching, repeated START, or arbitration.
module i2c_master #(
    parameter [7:0] HALF_CLKS = 8'd50
)(
    input wire clk, rst_n, start, read_mode,
    input wire [6:0] addr,
    input wire [7:0] data_in,
    input wire scl_in, sda_in,
    output reg scl_low, sda_low,
    output reg [7:0] data_out,
    output reg done, error
);
    localparam [3:0] IDLE       = 4'd0,
                     START_HOLD = 4'd1,
                     SEND_LOW   = 4'd2,
                     SEND_HIGH  = 4'd3,
                     ACK_LOW    = 4'd4,
                     ACK_HIGH   = 4'd5,
                     RECV_LOW   = 4'd6,
                     RECV_HIGH  = 4'd7,
                     NACK_LOW   = 4'd8,
                     NACK_HIGH  = 4'd9,
                     STOP_LOW   = 4'd10,
                     STOP_HIGH  = 4'd11,
                     STOP_FREE  = 4'd12;
    reg [3:0] state;
    reg [7:0] count, tx_shift, saved_data, rx_shift;
    reg [2:0] bit_index;
    reg address_phase, reading;

    always @(posedge clk) begin
        if (!rst_n) begin
            state <= IDLE; count <= 0; scl_low <= 0; sda_low <= 0;
            data_out <= 0; done <= 0; error <= 0;
            tx_shift <= 0; saved_data <= 0; rx_shift <= 0;
            bit_index <= 0; address_phase <= 0; reading <= 0;
        end else begin
            done <= 0;
            if (state == IDLE) begin
                if (start) begin
                    count <= 0; error <= 0; data_out <= 0;
                    if (!scl_in || !sda_in) begin
                        error <= 1;
                        done <= 1;  // bus is not free
                    end else begin
                        sda_low <= 1;  // START while SCL is high
                        scl_low <= 0;
                        tx_shift <= {addr, read_mode};
                        saved_data <= data_in;
                        address_phase <= 1;
                        reading <= read_mode;
                        bit_index <= 3'd7;
                        rx_shift <= 0;
                        state <= START_HOLD;
                    end
                end
            end else begin
                // Change SDA only after SCL has been driven low for two
                // system clocks; avoid an unintended START/STOP from skew.
                if (count == 8'd1) begin
                    case (state)
                        SEND_LOW: sda_low <= !tx_shift[bit_index];
                        ACK_LOW, RECV_LOW, NACK_LOW: sda_low <= 0;
                        STOP_LOW: sda_low <= 1;
                        default: begin end
                    endcase
                end
                if (count == HALF_CLKS - 8'd1) begin
                    count <= 0;
                    case (state)
                        START_HOLD: begin
                            scl_low <= 1; state <= SEND_LOW;
                        end
                        SEND_LOW: begin
                            scl_low <= 0; state <= SEND_HIGH;
                        end
                        SEND_HIGH: begin
                            scl_low <= 1;
                            if (bit_index == 0) begin
                                state <= ACK_LOW;
                            end else begin
                                bit_index <= bit_index - 3'd1;
                                state <= SEND_LOW;
                            end
                        end
                        ACK_LOW: begin
                            scl_low <= 0; state <= ACK_HIGH;
                        end
                        ACK_HIGH: begin
                            scl_low <= 1;
                            if (sda_in) begin
                                error <= 1; state <= STOP_LOW;
                            end else if (address_phase) begin
                                address_phase <= 0; bit_index <= 3'd7;
                                if (reading) begin
                                    state <= RECV_LOW;
                                end else begin
                                    tx_shift <= saved_data;
                                    state <= SEND_LOW;
                                end
                            end else begin
                                state <= STOP_LOW;
                            end
                        end
                        RECV_LOW: begin
                            scl_low <= 0; state <= RECV_HIGH;
                        end
                        RECV_HIGH: begin
                            rx_shift[bit_index] <= sda_in;
                            scl_low <= 1;
                            if (bit_index == 0) state <= NACK_LOW;
                            else begin
                                bit_index <= bit_index - 3'd1; state <= RECV_LOW;
                            end
                        end
                        NACK_LOW: begin // SDA released: master NACKs last byte
                            scl_low <= 0; state <= NACK_HIGH;
                        end
                        NACK_HIGH: begin
                            scl_low <= 1; state <= STOP_LOW;
                            data_out <= rx_shift;
                        end
                        STOP_LOW: begin
                            scl_low <= 0; state <= STOP_HIGH;
                        end
                        STOP_HIGH: begin
                            sda_low <= 0; state <= STOP_FREE;
                        end
                        STOP_FREE: begin
                            done <= 1; state <= IDLE;
                        end
                        default: begin
                            state <= IDLE; scl_low <= 0; sda_low <= 0; error <= 1; done <= 1;
                        end
                    endcase
                end else count <= count + 8'd1;
            end
        end
    end
endmodule
`}],a=`tt_um_amathya_reddy_serial_bridge`,o=`Amathya-Reddy/wafermind-site`,s=`https://github.com/Amathya-Reddy/uart-i2c-spi-asic/actions/runs/51107261164`,c=`https://amathya-reddy.github.io/uart-i2c-spi-asic/`,l=(e,t)=>{if(!e)throw Error(t)},u=`tt_um_wafermind_counter`,d=`\`default_nettype none
module tt_um_wafermind_counter (
    input wire [7:0] ui_in, output wire [7:0] uo_out,
    input wire [7:0] uio_in, output wire [7:0] uio_out,
    output wire [7:0] uio_oe, input wire ena, input wire clk, input wire rst_n
);
    wire _unused = &{ena, ui_in, uio_in, 1'b0};
    assign uio_oe = 8'b0;
    assign uio_out = 8'b0;
    counter dut(.clk(clk), .reset(~rst_n), .count(uo_out));
endmodule
`;function f(e){let t=e.files.filter(e=>e.kind===`rtl`).map(({name:e,text:t})=>({name:e,text:t})),n=e.top,a=n===`tt_um_amathya_reddy_serial_bridge`&&t.length===i.length&&i.every(e=>t.some(t=>t.name===e.name&&t.text===e.text)),o=n===`counter`&&t.length===1&&t[0].text===r.files[0].text;return o&&(n=u,t.push({name:`wm_wrapper.v`,text:d})),{top:n,files:t,serial:a,counter:o}}async function p({top:e,files:t,serial:n},r,i){l(/^tt_um_[a-zA-Z0-9_]{1,54}$/.test(e),`A compatible top module must start with tt_um_. Load the serial example or add a Tiny Tapeout wrapper.`),l([`1x1`,`1x2`,`2x2`,`3x2`,`4x2`,`4x4`].includes(r),`Choose a supported tile size.`),l(Number.isInteger(i)&&i>=1e4&&i<=2e8,`Enter a clock between 0.01 and 200 MHz in whole hertz.`),l(t.length>=1&&t.length<=16,`Choose 1 to 16 self-contained RTL files.`);let a=new Set,o=new TextEncoder,s=0;for(let e of t)l(/^[a-zA-Z_][a-zA-Z0-9_.-]{0,70}\.s?v$/.test(e.name)&&!e.name.includes(`..`)&&!a.has(e.name.toLowerCase()),`Check RTL filenames for duplicates or invalid characters.`),a.add(e.name.toLowerCase()),l(e.text.trim()&&!/\x00|\x60include\b|\$(?:system|fopen|readmem[hb]|writemem[hb]|shell|load|sdf_annotate|dump\w*)\b/i.test(e.text),`Use self-contained RTL files without external includes or file access.`),s+=o.encode(e.text).length;l(s<=262144,`RTL must fit in 256 KiB.`);let c=t.map(e=>e.text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,` `)).join(`
`);l(RegExp(`\\bmodule\\s+`+e+`\\b`).test(c),`The selected top module is missing from your RTL.`);for(let e of[`ui_in`,`uo_out`,`uio_in`,`uio_out`,`uio_oe`,`ena`,`clk`,`rst_n`])l(RegExp(`\\b`+e+`\\b`).test(c),`Missing Tiny Tapeout port `+e+`.`);if(n&&r===`2x2`&&i===1e7)return`serial`;l(typeof CompressionStream<`u`,`Use a browser with gzip support for custom projects.`);let u=o.encode(JSON.stringify({top:e,tiles:r,hz:i,files:t}));l(u.length<=294912,`Project metadata is too large for dispatch.`);let d=await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream(`gzip`))).arrayBuffer();return l(d.byteLength<=45e3,`Compressed RTL exceeds the 45 KB GitHub dispatch limit. Split the project or use Azure.`),btoa(String.fromCharCode(...new Uint8Array(d)))}function m(e){return l(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,99}$/.test(e),`Enter a GitHub owner/repository with this workflow enabled on main.`),{api:`https://api.github.com/repos/`+e+`/actions`,web:`https://github.com/`+e+`/actions`}}async function h(e,t,n,r){let{api:i}=m(t);l(/^github_pat_[A-Za-z0-9_]{20,240}$/.test(r),`Use a fine-grained GitHub token scoped to this repository, or choose Run on GitHub.`);let a=await e(i+`/workflows/ihp.yml/dispatches`,{method:`POST`,redirect:`error`,referrerPolicy:`no-referrer`,credentials:`omit`,headers:{Accept:`application/vnd.github+json`,"Content-Type":`application/json`,"X-GitHub-Api-Version":`2026-03-10`,Authorization:`Bearer `+r},body:JSON.stringify({ref:`main`,inputs:{project:n}})});if(l(a.ok,`GitHub rejected the request (HTTP `+a.status+`). Check the repository, workflow and Actions write permission.`),a.status===204)return null;let o=(await a.json()).workflow_run_id;return l(Number.isSafeInteger(o)&&o>0,`Check the workflow page for the accepted run.`),o}var g=(e,t)=>`<a href="`+n(e)+`" target="_blank" rel="noopener noreferrer">`+n(t)+` ↗</a>`,_=[`GDSII-and-metrics`,`GDS_logs`,`tt_submission`,`precheck_reports`,`gds_render`,`gatelevel_test_results`,`RTL-test-results`];async function v(e,t,r,i){let a=g(e.web+`/runs/`+t,`Build `+t+` on GitHub`),o=async n=>{let r=await fetch(e.api+`/runs/`+t+n,{credentials:`omit`,signal:i,redirect:`error`,referrerPolicy:`no-referrer`});if(!r.ok)throw Error();return r.json()};r.innerHTML=a+` · Waiting for build status`;try{for(let s=0;s<42&&!i.aborted&&r.isConnected;s++){let i=await o(``);if(i.id!==t||!String(i.path).startsWith(`.github/workflows/ihp.yml`))throw Error();if(r.innerHTML=a+` · `+n(i.conclusion||i.status.replaceAll(`_`,` `)),i.status===`completed`){let n=(await o(`/artifacts`)).artifacts;for(let i of n)!i.expired&&Number.isSafeInteger(i.id)&&_.includes(i.name)&&r.insertAdjacentHTML(`beforeend`,`<div>`+g(e.web+`/runs/`+t+`/artifacts/`+i.id,i.name)+`</div>`);return}await new Promise(e=>setTimeout(e,3e4))}}catch{i.aborted||(r.innerHTML=a+` · Open GitHub to check progress and download files.`)}}function y(r,l,u){let d=f(r),_=r.ihpRun,y=_&&Number.isSafeInteger(_.id)&&_.id>0&&typeof _.repo==`string`;e(`Tiny Tapeout · IHP 130 nm`,`<div class="ihp-grid"><section><h3>Build the current RTL</h3><p><code>`+n(d.top||`Select a top module`)+`</code> · `+d.files.length+` RTL files</p>`+(d.counter?`<p>The starter counter gets a Tiny Tapeout wrapper with active-low reset and count on the output pins.</p>`:``)+`<div class="pair"><label>Tiles<select id="ihp-tiles">`+[`1x1`,`1x2`,`2x2`,`3x2`,`4x2`,`4x4`].map(e=>`<option `+(e===(d.counter?`1x1`:`2x2`)?`selected`:``)+`>`+e+`</option>`).join(``)+`</select></label><label>Clock (MHz)<input type="number" min="0.01" max="200" step="0.000001" value="10" id="ihp-clock"></label></div><p id="ihp-scope"></p><label>GitHub repository<input spellcheck="false" autocomplete="off" id="ihp-repo" value="`+n(y?_.repo:o)+`"></label><p>Use a repository you can run Actions in. You can `+g(`https://github.com/`+o+`/fork`,`fork this project`)+` and enable Actions on main.</p><label class="ihp-consent"><input id="ihp-public" type="checkbox">I can share these sources, logs and artifacts on GitHub. Public repositories expose them publicly.</label><div class="row"><button class="primary" id="ihp-copy">Copy project code</button><span id="ihp-workflow"></span></div><p id="ihp-paste">On GitHub, select Run workflow, paste the code in Project, then run it on main.</p><details><summary>Run directly from Wafermind</summary><p>Use a short-lived fine-grained GitHub token with Actions write access only for the chosen repository. It goes directly to GitHub for this request and is never saved by Wafermind.</p><label>One-use authorization<input type="password" id="ihp-key" autocomplete="off" spellcheck="false"></label><button id="ihp-run" class="primary">Run IHP build</button></details><div role="status" id="ihp-status"></div><div id="ihp-run-link"></div></section><section><h3>UART · I²C · SPI reference</h3><a href="`+c+`" target="_blank" rel="noopener noreferrer"><img width="420" height="314" src="/assets/build/serial-layout.png" alt="Open the routed serial bridge in the interactive layout viewer"></a><p>Verified reference layout · 2 × 2 tiles · 10 MHz · 10/10 prechecks passed. These files belong to the original example.</p><div class="row"><a download href="/assets/build/tt_um_amathya_reddy_serial_bridge.gds">Download GDSII</a>`+g(c,`View layers`)+g(s,`Reports`)+`</div><button id="ihp-example">Load example in editor</button><details><summary>Custom RTL requirements</summary><p>Use a tt_um_ top module with the standard ports ui_in, uo_out, uio_in, uio_out, uio_oe, clk, rst_n and ena. The five buses are 8 bits wide. The IHP build uses the clock and tile settings here.</p><p>GitHub packages the layout in GDSII-and-metrics. Download GDS_logs, tt_submission and precheck_reports for the full results. GitHub sign-in may be required.</p></details></section></div>`,!0);let b=new AbortController,x=t(`ihp-status`),S=t(`ihp-run-link`),C=t(`ihp-key`);t(`modal`).addEventListener(`close`,()=>{C.value=``,b.abort()},{once:!0});let w=()=>[t(`ihp-tiles`).value,Math.round(Number(t(`ihp-clock`).value)*1e6)],T=()=>{let[e,n]=w();t(`ihp-scope`).textContent=d.serial&&e===`2x2`&&n===1e7?`The original serial design runs RTL tests, layout, precheck and gate-level tests.`:`Custom RTL runs layout and precheck only. Editor testbenches stay here. Run simulation separately on Azure.`,x.textContent=``,t(`ihp-workflow`).textContent=``;try{t(`ihp-workflow`).innerHTML=g(m(t(`ihp-repo`).value.trim()).web+`/workflows/ihp.yml`,`Run on GitHub`)}catch{}};for(let e of[`ihp-tiles`,`ihp-clock`,`ihp-repo`])t(e).oninput=T;if(T(),y)try{S.innerHTML=g(m(_.repo).web+`/runs/`+_.id,`Previous IHP build `+_.id)}catch{}t(`ihp-example`).onclick=()=>{l(function(e){return{name:`UART I2C SPI`,project:e,top:a,bench:``,clock:`clk`,period:100,platform:`sky130hd`,target:`gds`,files:structuredClone(i)}}(crypto.randomUUID()))};let E=!1;async function D(e){if(E)return;E=!0;let n=e?C.value.trim():``;C.value=``;let r=t(`ihp-repo`).value.trim();try{if(!t(`ihp-public`).checked)throw Error(`Confirm that this design can be shared before continuing.`);let i=m(r),a=await p(d,...w());if(b.signal.aborted||!x.isConnected)return;if(!e){try{await navigator.clipboard.writeText(a),x.textContent=`Project code copied. Paste it into the GitHub workflow.`}catch{x.innerHTML=`<label>Copy this project code<textarea readonly id="ihp-code"></textarea></label>`,t(`ihp-code`).value=a,t(`ihp-code`).select()}return}x.textContent=`Submitting to GitHub…`,t(`ihp-run`).disabled=!0;let o=await h(fetch,r,a,n);if(!x.isConnected||b.signal.aborted)return;x.textContent=`Build accepted. Follow it on GitHub to cancel or review the reports.`,o?(u({repo:r,id:o}),v(i,o,S,b.signal)):S.innerHTML=g(i.web+`/workflows/ihp.yml`,`Open the workflow`)}catch(e){x.isConnected&&(x.textContent=e instanceof TypeError?`Could not confirm submission. Check GitHub before trying again.`:e.message,t(`ihp-run`).disabled=!1)}finally{E=!1}}t(`ihp-copy`).onclick=()=>D(!1),t(`ihp-run`).onclick=()=>D(!0)}export{y as showIhp};